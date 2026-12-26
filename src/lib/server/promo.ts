import type { PoolClient } from "pg";
import { ensureSchema, getPool } from "./db";
import type { SiteSettings } from "../site-settings-types";

export interface PromoCodeRecord {
  id: number;
  code: string;
  description: string | null;
  discount_type: "percent" | "fixed";
  percent_value: number;
  max_discount_inr: number | null;
  max_discount_usd: number | null;
  fixed_amount_inr: number;
  fixed_amount_usd: number;
  min_order_inr: number;
  min_order_usd: number;
  applicable_plans: "all" | "pro" | "business";
  applicable_cycles: "all" | "monthly" | "yearly";
  usage_limit: number | null;
  per_user_limit: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CheckoutQuoteResult {
  ok: boolean;
  error?: string;
  planTier: "pro" | "business";
  billingCycle: "monthly" | "yearly";
  currency: "INR" | "USD";
  baseAmount: number;
  upgradeCredit: number;
  upgradeCreditLabel: string | null;
  promoCode: string | null;
  promoDescription: string | null;
  promoDiscount: number;
  coinUnitValue: number;
  maxCoinsPolicyCap: number;
  userGreenCoins: number;
  maxCoinsApplicable: number;
  coinsApplied: number;
  coinsDiscount: number;
  totalDiscount: number;
  finalAmount: number;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getPlanBaseAmount(
  planTier: "pro" | "business",
  billingCycle: "monthly" | "yearly",
  currency: "INR" | "USD",
  pricing: SiteSettings["pricing"]
): number {
  if (currency === "INR") {
    if (planTier === "pro") {
      return billingCycle === "yearly" ? Number(pricing.proYearlyInr) : Number(pricing.proPriceInr);
    }
    return billingCycle === "yearly"
      ? Number(pricing.businessYearlyInr)
      : Number(pricing.businessPriceInr);
  }
  if (planTier === "pro") {
    return billingCycle === "yearly" ? Number(pricing.proYearlyUsd) : Number(pricing.proPriceUsd);
  }
  return billingCycle === "yearly"
    ? Number(pricing.businessYearlyUsd)
    : Number(pricing.businessPriceUsd);
}

export async function computeCheckoutQuote(params: {
  userId?: string | null;
  userGreenCoins: number;
  planTier: "pro" | "business";
  billingCycle: "monthly" | "yearly";
  currency: "INR" | "USD";
  upgradeCredit?: number;
  upgradeCreditLabel?: string | null;
  promoCode?: string | null;
  useGreenCoins?: boolean;
  requestedCoins?: number | null;
  siteSettings: SiteSettings;
  dbClient?: PoolClient;
  lockPromoRow?: boolean;
}): Promise<CheckoutQuoteResult> {
  const { planTier, billingCycle, currency, siteSettings } = params;
  const baseAmount = round2(
    Math.max(0, getPlanBaseAmount(planTier, billingCycle, currency, siteSettings.pricing))
  );
  const upgradeCredit = round2(
    Math.max(0, Math.min(baseAmount, Number(params.upgradeCredit) || 0))
  );
  const upgradeCreditLabel = upgradeCredit > 0 ? params.upgradeCreditLabel || "Active plan credit" : null;
  const afterUpgradeCredit = round2(Math.max(0, baseAmount - upgradeCredit));
  const userGreenCoins = Math.max(0, Math.floor(Number(params.userGreenCoins) || 0));
  const maxCoinsPolicyCap = Math.max(
    0,
    Math.floor(
      billingCycle === "yearly"
        ? Number(siteSettings.coins.maxCheckoutCoinsYearly ?? 50)
        : Number(siteSettings.coins.maxCheckoutCoinsMonthly ?? 10)
    )
  );
  const coinUnitValue =
    currency === "INR"
      ? Math.max(0.01, Number(siteSettings.coins.coinValueInr ?? 1))
      : Math.max(0.01, Number(siteSettings.coins.coinValueUsd ?? 0.01));

  let promoCode: string | null = null;
  let promoDescription: string | null = null;
  let promoDiscount = 0;

  const rawCode = (params.promoCode || "").trim().toUpperCase();
  if (rawCode) {
    if (!params.dbClient) {
      await ensureSchema();
    }
    const runner = params.dbClient || getPool();
    const lockSql = params.dbClient && params.lockPromoRow ? " FOR UPDATE" : "";
    const res = await runner.query(
      `SELECT * FROM promo_codes WHERE lower(code) = lower($1) LIMIT 1${lockSql}`,
      [rawCode]
    );
    if (res.rows.length === 0) {
      return buildQuoteError(params, baseAmount, upgradeCredit, upgradeCreditLabel, maxCoinsPolicyCap, coinUnitValue, "Promo code not found.");
    }
    const row = res.rows[0];
    if (!row.is_active) {
      return buildQuoteError(params, baseAmount, upgradeCredit, upgradeCreditLabel, maxCoinsPolicyCap, coinUnitValue, "This promo code is no longer active.");
    }
    if (row.expires_at && Date.parse(row.expires_at) <= Date.now()) {
      return buildQuoteError(params, baseAmount, upgradeCredit, upgradeCreditLabel, maxCoinsPolicyCap, coinUnitValue, "This promo code has expired.");
    }
    if (row.applicable_plans !== "all" && row.applicable_plans !== planTier) {
      return buildQuoteError(
        params,
        baseAmount,
        upgradeCredit,
        upgradeCreditLabel,
        maxCoinsPolicyCap,
        coinUnitValue,
        `This promo code is valid only for the ${row.applicable_plans === "pro" ? "Pro" : "Business"} plan.`
      );
    }
    if (row.applicable_cycles !== "all" && row.applicable_cycles !== billingCycle) {
      return buildQuoteError(
        params,
        baseAmount,
        upgradeCredit,
        upgradeCreditLabel,
        maxCoinsPolicyCap,
        coinUnitValue,
        `This promo code is valid only for ${row.applicable_cycles} billing.`
      );
    }

    const minOrder = Number(currency === "INR" ? row.min_order_inr : row.min_order_usd) || 0;
    const otherMinOrder = Number(currency === "INR" ? row.min_order_usd : row.min_order_inr) || 0;
    if (minOrder > 0 && afterUpgradeCredit < minOrder) {
      const sym = currency === "INR" ? "₹" : "$";
      return buildQuoteError(
        params,
        baseAmount,
        upgradeCredit,
        upgradeCreditLabel,
        maxCoinsPolicyCap,
        coinUnitValue,
        `Minimum payable amount of ${sym}${minOrder} is required for this promo code.`
      );
    }
    if (minOrder === 0 && otherMinOrder > 0 && row.discount_type === "percent") {
      return buildQuoteError(
        params,
        baseAmount,
        upgradeCredit,
        upgradeCreditLabel,
        maxCoinsPolicyCap,
        coinUnitValue,
        `This promo code is not configured for ${currency} checkout.`
      );
    }

    if (row.usage_limit != null) {
      const pendingRes = await runner.query(
        `SELECT COUNT(*)::int AS cnt FROM payment_orders
         WHERE lower(promo_code) = lower($1)
           AND status IN ('pending', 'processing')
           AND (expires_at IS NULL OR expires_at > now())`,
        [row.code]
      );
      const effectiveUsed = Number(row.used_count || 0) + Number(pendingRes.rows[0]?.cnt || 0);
      if (effectiveUsed >= Number(row.usage_limit)) {
        return buildQuoteError(
          params,
          baseAmount,
          upgradeCredit,
          upgradeCreditLabel,
          maxCoinsPolicyCap,
          coinUnitValue,
          "This promo code has reached its redemption limit."
        );
      }
    }

    if (params.userId && row.per_user_limit != null) {
      const userUseRes = await runner.query(
        `SELECT COUNT(*)::int AS cnt FROM payment_orders
         WHERE user_id = $1
           AND lower(promo_code) = lower($2)
           AND (
             status IN ('succeeded', 'refunded')
             OR (status IN ('pending', 'processing') AND (expires_at IS NULL OR expires_at > now()))
           )`,
        [params.userId, row.code]
      );
      if (Number(userUseRes.rows[0]?.cnt || 0) >= Number(row.per_user_limit)) {
        return buildQuoteError(
          params,
          baseAmount,
          upgradeCredit,
          upgradeCreditLabel,
          maxCoinsPolicyCap,
          coinUnitValue,
          "You have already used this promo code."
        );
      }
    }

    if (row.discount_type === "fixed") {
      const fixedVal = Number(currency === "INR" ? row.fixed_amount_inr : row.fixed_amount_usd) || 0;
      if (fixedVal <= 0) {
        return buildQuoteError(
          params,
          baseAmount,
          upgradeCredit,
          upgradeCreditLabel,
          maxCoinsPolicyCap,
          coinUnitValue,
          `This promo code does not have a ${currency} discount configured.`
        );
      }
      promoDiscount = round2(Math.min(afterUpgradeCredit, fixedVal));
    } else {
      const pct = Math.max(0, Math.min(100, Number(row.percent_value) || 0));
      let rawDisc = round2((afterUpgradeCredit * pct) / 100);
      const maxCap =
        currency === "INR"
          ? row.max_discount_inr != null
            ? Number(row.max_discount_inr)
            : null
          : row.max_discount_usd != null
            ? Number(row.max_discount_usd)
            : null;
      if (maxCap != null && maxCap > 0) {
        rawDisc = Math.min(rawDisc, maxCap);
      }
      promoDiscount = round2(Math.min(afterUpgradeCredit, rawDisc));
    }

    promoCode = String(row.code);
    promoDescription = row.description ? String(row.description) : null;
  }

  const afterPromo = round2(Math.max(0, afterUpgradeCredit - promoDiscount));
  const maxCoinsByAmount = Math.floor((afterPromo + 1e-9) / coinUnitValue);
  const maxCoinsApplicable = Math.max(
    0,
    Math.min(userGreenCoins, maxCoinsPolicyCap, maxCoinsByAmount)
  );

  let coinsApplied = 0;
  if (params.useGreenCoins && maxCoinsApplicable > 0) {
    if (params.requestedCoins !== undefined && params.requestedCoins !== null) {
      if (typeof params.requestedCoins === "number" && Number.isFinite(params.requestedCoins)) {
        coinsApplied = Math.max(0, Math.min(Math.floor(params.requestedCoins), maxCoinsApplicable));
      } else {
        coinsApplied = 0;
      }
    } else {
      coinsApplied = maxCoinsApplicable;
    }
  }

  const coinsDiscount = round2(Math.min(afterPromo, coinsApplied * coinUnitValue));
  const totalDiscount = round2(Math.min(baseAmount, upgradeCredit + promoDiscount + coinsDiscount));
  const finalAmount = round2(Math.max(0, baseAmount - totalDiscount));

  return {
    ok: true,
    planTier,
    billingCycle,
    currency,
    baseAmount,
    upgradeCredit,
    upgradeCreditLabel,
    promoCode,
    promoDescription,
    promoDiscount,
    coinUnitValue,
    maxCoinsPolicyCap,
    userGreenCoins,
    maxCoinsApplicable,
    coinsApplied,
    coinsDiscount,
    totalDiscount,
    finalAmount,
  };
}

function buildQuoteError(
  params: {
    userGreenCoins: number;
    planTier: "pro" | "business";
    billingCycle: "monthly" | "yearly";
    currency: "INR" | "USD";
  },
  baseAmount: number,
  upgradeCredit: number,
  upgradeCreditLabel: string | null,
  maxCoinsPolicyCap: number,
  coinUnitValue: number,
  error: string
): CheckoutQuoteResult {
  const afterCredit = round2(Math.max(0, baseAmount - upgradeCredit));
  const userGreenCoins = Math.max(0, Math.floor(Number(params.userGreenCoins) || 0));
  const maxCoinsApplicable = Math.max(
    0,
    Math.min(userGreenCoins, maxCoinsPolicyCap, Math.floor((afterCredit + 1e-9) / coinUnitValue))
  );
  return {
    ok: false,
    error,
    planTier: params.planTier,
    billingCycle: params.billingCycle,
    currency: params.currency,
    baseAmount,
    upgradeCredit,
    upgradeCreditLabel,
    promoCode: null,
    promoDescription: null,
    promoDiscount: 0,
    coinUnitValue,
    maxCoinsPolicyCap,
    userGreenCoins,
    maxCoinsApplicable,
    coinsApplied: 0,
    coinsDiscount: 0,
    totalDiscount: upgradeCredit,
    finalAmount: afterCredit,
  };
}
