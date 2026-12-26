import crypto from "crypto";
import type { NextRequest } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "./db";
import {
  AuthUserRecord,
  DEVICE_ID_COOKIE,
  getCurrentUser,
  getLocalDayKey,
  getViewerTimeZoneFromCookies,
} from "./auth";
import { extractClientIP, isIPv4, lookupGeoIp, parseDeviceLabel } from "./ip-intel";
import { getSiteSettings } from "./site-settings";
import { getUserActivePlanState } from "./plan-upgrade";
import { ActivePendingOrderInfo, getActivePendingOrderForUser } from "./payments";
import { PlanTier, PricingCurrency } from "../plans";

export interface QuotaStatus {
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  name: string | null;
  planTier: PlanTier;
  billingCycle?: "monthly" | "yearly";
  planStartedAt?: string | null;
  planExpiresAt?: string | null;
  activePlanPaidAmount?: number;
  activePlanBaseAmount?: number;
  activePlanCurrency?: PricingCurrency | null;
  pendingOrder?: ActivePendingOrderInfo | null;
  period: "day" | "month";
  limit: number;
  used: number;
  bonusRuns: number;
  remaining: number;
  greenCoins: number;
  coinsPerCheck: number;
  coinsToRedeem: number;
  adsEnabled: boolean;
  canRun: boolean;
  dayKey: string;
  timezone: string;
  countryCode: string | null;
  pricingCurrency: PricingCurrency;
  source: "database" | "fallback";
}

function sha256(val: string): string {
  return crypto.createHash("sha256").update(val).digest("hex");
}

function ipv4Subnet24(ip: string | null): string | null {
  if (!ip || !isIPv4(ip)) return null;
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
}

function buildAnonymousBuckets(params: {
  req: NextRequest | Request;
  deviceHash?: string | null;
  deviceSignal?: string | null;
  cookieDid?: string | null;
}): { type: string; value: string }[] {
  const buckets: { type: string; value: string }[] = [];
  const ip = extractClientIP(params.req);
  const ua = params.req.headers.get("user-agent") || "";
  const dev = parseDeviceLabel(ua);

  const cleanDevice = (params.deviceHash || "").trim().slice(0, 128);
  if (cleanDevice && cleanDevice !== "ssr") {
    buckets.push({ type: "device_hash", value: cleanDevice });
  }

  if (params.cookieDid && params.cookieDid.length >= 16) {
    buckets.push({ type: "cookie_id", value: sha256(params.cookieDid) });
  }

  if (ip) {
    const hardwareSig = (params.deviceSignal || `${dev.deviceType}|${dev.os}`).trim().slice(0, 120);
    buckets.push({
      type: "ip_device_hash",
      value: sha256(`${ip}|${dev.os}|${dev.deviceType}|${hardwareSig}`),
    });
    const subnet = ipv4Subnet24(ip);
    if (subnet) {
      const sig = `${subnet}|${dev.os}|${dev.deviceType}|${hardwareSig}`;
      buckets.push({ type: "subnet_ua_hash", value: sha256(sig) });
    }
  }

  if (buckets.length === 0) {
    buckets.push({ type: "ua_fallback", value: sha256(ua || "local-browser") });
  }

  return buckets;
}

async function ensurePaidPlanAndCycleFresh(user: AuthUserRecord): Promise<{
  expired: boolean;
  monthlyRunsUsed: number;
  bonusRuns: number;
  greenCoins: number;
}> {
  const pool = getPool();
  if (user.planExpiresAt) {
    const expMs = Date.parse(user.planExpiresAt);
    if (Number.isFinite(expMs) && Date.now() >= expMs) {
      await pool.query(
        `UPDATE users
         SET plan_tier = 'free',
             billing_cycle = 'monthly',
             monthly_runs_used = 0,
             plan_expires_at = NULL,
             active_order_ref = NULL,
             updated_at = now()
         WHERE id = $1 AND plan_expires_at IS NOT NULL AND plan_expires_at <= now()`,
        [user.id]
      );
      return {
        expired: true,
        monthlyRunsUsed: 0,
        bonusRuns: user.bonusRuns,
        greenCoins: user.greenCoins,
      };
    }
  }

  const cycleStart = new Date(user.monthlyCycleStart);
  const daysElapsed = (Date.now() - cycleStart.getTime()) / (1000 * 60 * 60 * 24);
  if (daysElapsed >= 30) {
    const periods = Math.floor(daysElapsed / 30);
    const nextCycleStart = new Date(cycleStart.getTime() + periods * 30 * 24 * 60 * 60 * 1000);
    await pool.query(
      `UPDATE users
       SET monthly_runs_used = 0, monthly_cycle_start = $2, updated_at = now()
       WHERE id = $1 AND monthly_cycle_start = $3`,
      [user.id, nextCycleStart.toISOString(), user.monthlyCycleStart]
    );
    return {
      expired: false,
      monthlyRunsUsed: 0,
      bonusRuns: user.bonusRuns,
      greenCoins: user.greenCoins,
    };
  }
  return {
    expired: false,
    monthlyRunsUsed: user.monthlyRunsUsed,
    bonusRuns: user.bonusRuns,
    greenCoins: user.greenCoins,
  };
}

export async function getServerQuotaStatus(params: {
  req: NextRequest | Request;
  deviceHash?: string | null;
  deviceSignal?: string | null;
  cookieDid?: string | null;
  timezone?: string | null;
}): Promise<QuotaStatus> {
  const [geo, siteSettings] = await Promise.all([lookupGeoIp(params.req), getSiteSettings()]);
  const tz = geo.timezoneId || (await getViewerTimeZoneFromCookies()) || "UTC";
  const dayKey = getLocalDayKey(tz);
  const countryCode = geo.countryCode || (tz === "Asia/Kolkata" || tz === "Asia/Calcutta" ? "IN" : null);
  const pricingCurrency: PricingCurrency = countryCode === "IN" ? "INR" : "USD";

  const starterLimit = Math.max(1, Number(siteSettings.pricing.starterDailyChecks) || 3);
  const proLimit = Math.max(1, Number(siteSettings.pricing.proMonthlyChecks) || 500);
  const businessLimit = Math.max(1, Number(siteSettings.pricing.businessMonthlyChecks) || 1000);
  const freeCoinsRate = Math.max(0, Number(siteSettings.coins.freePerCheck) || 3);
  const paidCoinsRate = Math.max(0, Number(siteSettings.coins.paidPerCheck) || 5);
  const redeemCost = Math.max(1, Number(siteSettings.coins.redeemCost) || 15);

  if (!isDatabaseConfigured()) {
    return {
      authenticated: false,
      userId: null,
      email: null,
      name: null,
      planTier: "free",
      period: "day",
      limit: starterLimit,
      used: 0,
      bonusRuns: 0,
      remaining: starterLimit,
      greenCoins: 0,
      coinsPerCheck: freeCoinsRate,
      coinsToRedeem: redeemCost,
      adsEnabled: true,
      canRun: true,
      dayKey,
      timezone: tz,
      countryCode,
      pricingCurrency,
      source: "fallback",
    };
  }

  await ensureSchema();
  const pool = getPool();
  const user = await getCurrentUser();

  if (user) {
    const userTz =
      (user.timezone && user.timezone !== "UTC" ? user.timezone : null) ||
      geo.timezoneId ||
      "UTC";
    const userDayKey = getLocalDayKey(userTz);

    if (user.planTier === "pro" || user.planTier === "business") {
      const cycle = await ensurePaidPlanAndCycleFresh(user);
      if (!cycle.expired) {
        const planLimit = user.planTier === "business" ? businessLimit : proLimit;
        const remaining = Math.max(0, planLimit + cycle.bonusRuns - cycle.monthlyRunsUsed);
        const [activePlanState, pendingOrder] = await Promise.all([
          getUserActivePlanState(user.id).catch(() => null),
          getActivePendingOrderForUser(user.id, false).catch(() => null),
        ]);
        return {
          authenticated: true,
          userId: user.id,
          email: user.email,
          name: user.name,
          planTier: user.planTier,
          billingCycle: user.billingCycle === "yearly" ? "yearly" : "monthly",
          planStartedAt: user.planStartedAt,
          planExpiresAt: user.planExpiresAt,
          activePlanPaidAmount: activePlanState?.activePaidAmount ?? 0,
          activePlanBaseAmount: activePlanState?.activeBaseAmount ?? 0,
          activePlanCurrency: activePlanState?.activeCurrency ?? null,
          pendingOrder,
          period: "month",
          limit: planLimit,
          used: cycle.monthlyRunsUsed,
          bonusRuns: cycle.bonusRuns,
          remaining,
          greenCoins: cycle.greenCoins,
          coinsPerCheck: paidCoinsRate,
          coinsToRedeem: redeemCost,
          adsEnabled: false,
          canRun: remaining > 0,
          dayKey: userDayKey,
          timezone: userTz,
          countryCode,
          pricingCurrency,
          source: "database",
        };
      }
    }

    const buckets = buildAnonymousBuckets(params);
    buckets.push({ type: "user_id", value: user.id });

    const types = buckets.map((b) => b.type);
    const values = buckets.map((b) => b.value);

    const qRes = await pool.query(
      `SELECT COALESCE(MAX(runs_used), 0) AS max_used
       FROM anonymous_quotas
       WHERE day_key = $1 AND (identity_type, identity_value) IN (
         SELECT * FROM unnest($2::text[], $3::text[])
       )`,
      [userDayKey, types, values]
    );

    const used = Number(qRes.rows[0]?.max_used || 0);
    const remaining = Math.max(0, starterLimit + user.bonusRuns - used);
    const pendingOrder = await getActivePendingOrderForUser(user.id, false).catch(() => null);

    return {
      authenticated: true,
      userId: user.id,
      email: user.email,
      name: user.name,
      planTier: "free",
      billingCycle: "monthly",
      planStartedAt: null,
      planExpiresAt: null,
      pendingOrder,
      period: "day",
      limit: starterLimit,
      used,
      bonusRuns: user.bonusRuns,
      remaining,
      greenCoins: user.greenCoins,
      coinsPerCheck: freeCoinsRate,
      coinsToRedeem: redeemCost,
      adsEnabled: true,
      canRun: remaining > 0,
      dayKey: userDayKey,
      timezone: userTz,
      countryCode,
      pricingCurrency,
      source: "database",
    };
  }

  const buckets = buildAnonymousBuckets(params);
  const types = buckets.map((b) => b.type);
  const values = buckets.map((b) => b.value);
  const primaryDevice = (params.deviceHash || "").trim().slice(0, 128) || buckets[0].value;

  const [qRes, wRes] = await Promise.all([
    pool.query(
      `SELECT COALESCE(MAX(runs_used), 0) AS max_used
       FROM anonymous_quotas
       WHERE day_key = $1 AND (identity_type, identity_value) IN (
         SELECT * FROM unnest($2::text[], $3::text[])
       )`,
      [dayKey, types, values]
    ),
    pool.query(
      `SELECT green_coins, bonus_runs FROM anonymous_wallets WHERE device_hash = $1`,
      [primaryDevice]
    ),
  ]);

  const used = Number(qRes.rows[0]?.max_used || 0);
  const greenCoins = Number(wRes.rows[0]?.green_coins || 0);
  const bonusRuns = Number(wRes.rows[0]?.bonus_runs || 0);
  const remaining = Math.max(0, starterLimit + bonusRuns - used);

  return {
    authenticated: false,
    userId: null,
    email: null,
    name: null,
    planTier: "free",
    period: "day",
    limit: starterLimit,
    used,
    bonusRuns,
    remaining,
    greenCoins,
    coinsPerCheck: freeCoinsRate,
    coinsToRedeem: redeemCost,
    adsEnabled: true,
    canRun: remaining > 0,
    dayKey,
    timezone: tz,
    countryCode,
    pricingCurrency,
    source: "database",
  };
}

export async function consumeServerQuota(params: {
  req: NextRequest | Request;
  deviceHash?: string | null;
  deviceSignal?: string | null;
  cookieDid?: string | null;
  timezone?: string | null;
  toolSlug: string;
  description?: string;
  isSample?: boolean;
}): Promise<{ allowed: boolean; status: QuotaStatus; coinsEarned: number }> {
  const status = await getServerQuotaStatus(params);
  const awardCoins = params.isSample ? 0 : status.coinsPerCheck;

  if (status.source === "fallback") {
    return { allowed: true, status, coinsEarned: awardCoins };
  }

  if (!status.canRun || status.remaining <= 0) {
    return { allowed: false, status, coinsEarned: 0 };
  }

  const pool = getPool();
  const ip = extractClientIP(params.req);
  const ua = params.req.headers.get("user-agent") || "";
  const coinsEarned = awardCoins;
  const desc = params.description || `Preflight check (${params.toolSlug})`;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    if (status.authenticated && status.userId) {
      const uLock = await client.query(
        `SELECT plan_tier, monthly_runs_used, bonus_runs, green_coins, plan_expires_at
         FROM users WHERE id = $1 FOR UPDATE`,
        [status.userId]
      );
      if (uLock.rows.length === 0) {
        await client.query("ROLLBACK");
        return { allowed: false, status, coinsEarned: 0 };
      }
      const u = uLock.rows[0];
      const activePaid =
        (u.plan_tier === "pro" || u.plan_tier === "business") &&
        (!u.plan_expires_at || Date.parse(String(u.plan_expires_at)) > Date.now());

      if (activePaid) {
        const curUsed = Number(u.monthly_runs_used || 0);
        const curBonus = Number(u.bonus_runs || 0);
        const curRemaining = Math.max(0, status.limit + curBonus - curUsed);
        if (curRemaining <= 0) {
          await client.query("ROLLBACK");
          return { allowed: false, status: await getServerQuotaStatus(params), coinsEarned: 0 };
        }
        const useBonus = curUsed >= status.limit && curBonus > 0;
        const upd = await client.query(
          useBonus
            ? `UPDATE users
               SET bonus_runs = bonus_runs - 1,
                   green_coins = green_coins + $2,
                   last_seen_at = now(),
                   updated_at = now()
               WHERE id = $1 AND bonus_runs >= 1
               RETURNING green_coins`
            : `UPDATE users
               SET monthly_runs_used = monthly_runs_used + 1,
                   green_coins = green_coins + $2,
                   last_seen_at = now(),
                   updated_at = now()
               WHERE id = $1
               RETURNING green_coins`,
          [status.userId, coinsEarned]
        );
        if (upd.rows.length === 0) {
          await client.query("ROLLBACK");
          return { allowed: false, status: await getServerQuotaStatus(params), coinsEarned: 0 };
        }
        if (coinsEarned > 0) {
          const balanceAfter = Number(upd.rows[0].green_coins || 0);
          await client.query(
            `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
             VALUES ($1, $2, $3, $4, 'check_reward', $5, $6)`,
            [status.userId, params.deviceHash || null, coinsEarned, balanceAfter, params.toolSlug, desc]
          );
        }
      } else {
        const buckets = buildAnonymousBuckets(params);
        buckets.push({ type: "user_id", value: status.userId });
        const types = buckets.map((b) => b.type);
        const values = buckets.map((b) => b.value);
        const qRes = await client.query(
          `SELECT COALESCE(MAX(runs_used), 0) AS max_used
           FROM anonymous_quotas
           WHERE day_key = $1 AND (identity_type, identity_value) IN (
             SELECT * FROM unnest($2::text[], $3::text[])
           )`,
          [status.dayKey, types, values]
        );
        const curUsed = Number(qRes.rows[0]?.max_used || 0);
        const curBonus = Number(u.bonus_runs || 0);
        if (Math.max(0, status.limit + curBonus - curUsed) <= 0) {
          await client.query("ROLLBACK");
          return { allowed: false, status: await getServerQuotaStatus(params), coinsEarned: 0 };
        }
        const useBonus = curUsed >= status.limit && curBonus > 0;
        if (!useBonus) {
          const nextUsed = curUsed + 1;
          for (const b of buckets) {
            await client.query(
              `INSERT INTO anonymous_quotas (day_key, identity_type, identity_value, runs_used, last_ip, last_device_hash, last_user_agent, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7, now())
               ON CONFLICT (day_key, identity_type, identity_value)
               DO UPDATE SET runs_used = GREATEST(anonymous_quotas.runs_used + 1, $4),
                             last_ip = EXCLUDED.last_ip,
                             last_device_hash = EXCLUDED.last_device_hash,
                             last_user_agent = EXCLUDED.last_user_agent,
                             updated_at = now()`,
              [status.dayKey, b.type, b.value, nextUsed, ip, params.deviceHash || null, ua]
            );
          }
        }
        const upd = await client.query(
          useBonus
            ? `UPDATE users
               SET bonus_runs = bonus_runs - 1,
                   green_coins = green_coins + $2,
                   last_seen_at = now(),
                   updated_at = now()
               WHERE id = $1 AND bonus_runs >= 1
               RETURNING green_coins`
            : `UPDATE users
               SET green_coins = green_coins + $2,
                   last_seen_at = now(),
                   updated_at = now()
               WHERE id = $1
               RETURNING green_coins`,
          [status.userId, coinsEarned]
        );
        if (upd.rows.length === 0) {
          await client.query("ROLLBACK");
          return { allowed: false, status: await getServerQuotaStatus(params), coinsEarned: 0 };
        }
        if (coinsEarned > 0) {
          const balanceAfter = Number(upd.rows[0].green_coins || 0);
          await client.query(
            `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
             VALUES ($1, $2, $3, $4, 'check_reward', $5, $6)`,
            [status.userId, params.deviceHash || null, coinsEarned, balanceAfter, params.toolSlug, desc]
          );
        }
      }
    } else {
      const buckets = buildAnonymousBuckets(params);
      const primaryDevice = (params.deviceHash || "").trim().slice(0, 128) || buckets[0].value;
      await client.query(
        `INSERT INTO anonymous_wallets (device_hash, green_coins, bonus_runs, total_runs, last_ip, updated_at)
         VALUES ($1, 0, 0, 0, $2, now())
         ON CONFLICT (device_hash) DO NOTHING`,
        [primaryDevice, ip]
      );
      const wLock = await client.query(
        `SELECT green_coins, bonus_runs FROM anonymous_wallets WHERE device_hash = $1 FOR UPDATE`,
        [primaryDevice]
      );
      const types = buckets.map((b) => b.type);
      const values = buckets.map((b) => b.value);
      const qRes = await client.query(
        `SELECT COALESCE(MAX(runs_used), 0) AS max_used
         FROM anonymous_quotas
         WHERE day_key = $1 AND (identity_type, identity_value) IN (
           SELECT * FROM unnest($2::text[], $3::text[])
         )`,
        [status.dayKey, types, values]
      );
      const curUsed = Number(qRes.rows[0]?.max_used || 0);
      const curBonus = Number(wLock.rows[0]?.bonus_runs || 0);
      if (Math.max(0, status.limit + curBonus - curUsed) <= 0) {
        await client.query("ROLLBACK");
        return { allowed: false, status: await getServerQuotaStatus(params), coinsEarned: 0 };
      }
      const useBonus = curUsed >= status.limit && curBonus > 0;
      if (!useBonus) {
        const nextUsed = curUsed + 1;
        for (const b of buckets) {
          await client.query(
            `INSERT INTO anonymous_quotas (day_key, identity_type, identity_value, runs_used, last_ip, last_device_hash, last_user_agent, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, now())
             ON CONFLICT (day_key, identity_type, identity_value)
             DO UPDATE SET runs_used = GREATEST(anonymous_quotas.runs_used + 1, $4),
                           last_ip = EXCLUDED.last_ip,
                           last_device_hash = EXCLUDED.last_device_hash,
                           last_user_agent = EXCLUDED.last_user_agent,
                           updated_at = now()`,
            [status.dayKey, b.type, b.value, nextUsed, ip, primaryDevice, ua]
          );
        }
      }
      const walletRes = await client.query(
        useBonus
          ? `UPDATE anonymous_wallets
             SET green_coins = green_coins + $2,
                 bonus_runs = bonus_runs - 1,
                 total_runs = total_runs + 1,
                 last_ip = $3,
                 updated_at = now()
             WHERE device_hash = $1 AND bonus_runs >= 1
             RETURNING green_coins`
          : `UPDATE anonymous_wallets
             SET green_coins = green_coins + $2,
                 total_runs = total_runs + 1,
                 last_ip = $3,
                 updated_at = now()
             WHERE device_hash = $1
             RETURNING green_coins`,
        [primaryDevice, coinsEarned, ip]
      );
      if (walletRes.rows.length === 0) {
        await client.query("ROLLBACK");
        return { allowed: false, status: await getServerQuotaStatus(params), coinsEarned: 0 };
      }
      if (coinsEarned > 0) {
        const balanceAfter = Number(walletRes.rows[0].green_coins || 0);
        await client.query(
          `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
           VALUES (NULL, $1, $2, $3, 'check_reward', $4, $5)`,
          [primaryDevice, coinsEarned, balanceAfter, params.toolSlug, desc]
        );
      }
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  const fresh = await getServerQuotaStatus(params);
  return { allowed: true, status: fresh, coinsEarned };
}

export async function redeemServerGreenCoins(params: {
  req: NextRequest | Request;
  deviceHash?: string | null;
  deviceSignal?: string | null;
  cookieDid?: string | null;
  timezone?: string | null;
}): Promise<{ ok: boolean; error?: string; status: QuotaStatus }> {
  const status = await getServerQuotaStatus(params);
  if (status.source === "fallback") {
    return { ok: false, error: "Database is not connected yet.", status };
  }

  if (status.remaining >= status.limit) {
    return {
      ok: false,
      error: "You already have a full check allowance available. Use your remaining checks first.",
      status,
    };
  }

  const redeemCost = status.coinsToRedeem;
  if (status.greenCoins < redeemCost) {
    return {
      ok: false,
      error: `You need ${redeemCost} Green Coins to redeem 1 additional check.`,
      status,
    };
  }

  const pool = getPool();

  if (status.authenticated && status.userId) {
    const upd = await pool.query(
      `UPDATE users
       SET green_coins = green_coins - $2,
           bonus_runs = bonus_runs + 1,
           updated_at = now()
       WHERE id = $1 AND green_coins >= $2
       RETURNING green_coins`,
      [status.userId, redeemCost]
    );
    if (upd.rows.length === 0) {
      return { ok: false, error: "Insufficient Green Coins.", status };
    }
    const bal = Number(upd.rows[0].green_coins);
    await pool.query(
      `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
       VALUES ($1, $2, $3, $4, 'redeem_check', 'wallet', $5)`,
      [
        status.userId,
        params.deviceHash || null,
        -redeemCost,
        bal,
        `Redeemed ${redeemCost} Green Coins for 1 additional check`,
      ]
    );
  } else {
    const buckets = buildAnonymousBuckets(params);
    const primaryDevice = (params.deviceHash || "").trim().slice(0, 128) || buckets[0].value;
    const upd = await pool.query(
      `UPDATE anonymous_wallets
       SET green_coins = green_coins - $2,
           bonus_runs = bonus_runs + 1,
           updated_at = now()
       WHERE device_hash = $1 AND green_coins >= $2
       RETURNING green_coins`,
      [primaryDevice, redeemCost]
    );
    if (upd.rows.length === 0) {
      return { ok: false, error: "Insufficient Green Coins.", status };
    }
    const bal = Number(upd.rows[0].green_coins);
    await pool.query(
      `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
       VALUES (NULL, $1, $2, $3, 'redeem_check', 'wallet', $4)`,
      [
        primaryDevice,
        -redeemCost,
        bal,
        `Redeemed ${redeemCost} Green Coins for 1 additional check`,
      ]
    );
  }

  const fresh = await getServerQuotaStatus(params);
  return { ok: true, status: fresh };
}

export function getDeviceCookieFromRequest(req: NextRequest): string | null {
  return req.cookies.get(DEVICE_ID_COOKIE)?.value || null;
}
