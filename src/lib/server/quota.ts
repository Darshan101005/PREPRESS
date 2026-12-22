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
import { PlanTier, PricingCurrency } from "../plans";

export interface QuotaStatus {
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  name: string | null;
  planTier: PlanTier;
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

async function ensureMonthlyCycleFresh(user: AuthUserRecord): Promise<{
  monthlyRunsUsed: number;
  bonusRuns: number;
  greenCoins: number;
}> {
  const pool = getPool();
  const cycleStart = new Date(user.monthlyCycleStart);
  const daysElapsed = (Date.now() - cycleStart.getTime()) / (1000 * 60 * 60 * 24);
  if (daysElapsed >= 30) {
    await pool.query(
      `UPDATE users SET monthly_runs_used = 0, monthly_cycle_start = now(), updated_at = now() WHERE id = $1`,
      [user.id]
    );
    return {
      monthlyRunsUsed: 0,
      bonusRuns: user.bonusRuns,
      greenCoins: user.greenCoins,
    };
  }
  return {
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
  const tz = params.timezone || (await getViewerTimeZoneFromCookies());
  const dayKey = getLocalDayKey(tz);
  const [geo, siteSettings] = await Promise.all([lookupGeoIp(params.req), getSiteSettings()]);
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
    if (user.planTier === "pro" || user.planTier === "business") {
      const planLimit = user.planTier === "business" ? businessLimit : proLimit;
      const cycle = await ensureMonthlyCycleFresh(user);
      const remaining = Math.max(0, planLimit + cycle.bonusRuns - cycle.monthlyRunsUsed);
      return {
        authenticated: true,
        userId: user.id,
        email: user.email,
        name: user.name,
        planTier: user.planTier,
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
        dayKey,
        timezone: tz,
        countryCode,
        pricingCurrency,
        source: "database",
      };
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
      [dayKey, types, values]
    );

    const used = Number(qRes.rows[0]?.max_used || 0);
    const remaining = Math.max(0, starterLimit + user.bonusRuns - used);

    return {
      authenticated: true,
      userId: user.id,
      email: user.email,
      name: user.name,
      planTier: "free",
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
      dayKey,
      timezone: tz,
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

  if (status.authenticated && status.userId) {
    if (status.planTier === "pro" || status.planTier === "business") {
      const upd = await pool.query(
        `UPDATE users
         SET monthly_runs_used = monthly_runs_used + 1,
             green_coins = green_coins + $2,
             last_seen_at = now(),
             updated_at = now()
         WHERE id = $1
         RETURNING green_coins`,
        [status.userId, coinsEarned]
      );
      if (coinsEarned > 0) {
        const balanceAfter = Number(upd.rows[0]?.green_coins || 0);
        await pool.query(
          `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
           VALUES ($1, $2, $3, $4, 'check_reward', $5, $6)`,
          [status.userId, params.deviceHash || null, coinsEarned, balanceAfter, params.toolSlug, desc]
        );
      }
    } else {
      const buckets = buildAnonymousBuckets(params);
      buckets.push({ type: "user_id", value: status.userId });
      const nextUsed = status.used + 1;

      for (const b of buckets) {
        await pool.query(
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

      const upd = await pool.query(
        `UPDATE users
         SET green_coins = green_coins + $2,
             last_seen_at = now(),
             updated_at = now()
         WHERE id = $1
         RETURNING green_coins`,
        [status.userId, coinsEarned]
      );
      if (coinsEarned > 0) {
        const balanceAfter = Number(upd.rows[0]?.green_coins || 0);
        await pool.query(
          `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
           VALUES ($1, $2, $3, $4, 'check_reward', $5, $6)`,
          [status.userId, params.deviceHash || null, coinsEarned, balanceAfter, params.toolSlug, desc]
        );
      }
    }
  } else {
    const buckets = buildAnonymousBuckets(params);
    const nextUsed = status.used + 1;
    const primaryDevice = (params.deviceHash || "").trim().slice(0, 128) || buckets[0].value;

    for (const b of buckets) {
      await pool.query(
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

    const walletRes = await pool.query(
      `INSERT INTO anonymous_wallets (device_hash, green_coins, total_runs, last_ip, updated_at)
       VALUES ($1, $2, 1, $3, now())
       ON CONFLICT (device_hash)
       DO UPDATE SET green_coins = anonymous_wallets.green_coins + $2,
                     total_runs = anonymous_wallets.total_runs + 1,
                     last_ip = EXCLUDED.last_ip,
                     updated_at = now()
       RETURNING green_coins`,
      [primaryDevice, coinsEarned, ip]
    );
    if (coinsEarned > 0) {
      const balanceAfter = Number(walletRes.rows[0]?.green_coins || 0);
      await pool.query(
        `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
         VALUES (NULL, $1, $2, $3, 'check_reward', $4, $5)`,
        [primaryDevice, coinsEarned, balanceAfter, params.toolSlug, desc]
      );
    }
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
