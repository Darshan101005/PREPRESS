"use client";

import { GREEN_COIN_REDEEM_COST, normalizePlanTier, PlanTier, PricingCurrency } from "./plans";

export type { PlanTier, PricingCurrency };

export interface PendingOrderNotice {
  orderRef: string;
  planTier: "pro" | "business";
  billingCycle: "monthly" | "yearly";
  finalAmount: number;
  currency: "INR" | "USD";
  status: "pending" | "processing";
  expiresAt: string | null;
  checkoutUrl?: string | null;
}

export interface UsageState {
  dateKey: string;
  dailyChecksUsed: number;
  dailyFreeLimit: number;
  bonusCredits: number;
  refillUnlocked: boolean;
  greenCoins: number;
  totalChecksLifetime: number;
  totalSheetsSaved: number;
  planTier: PlanTier;
  billingCycle: "monthly" | "yearly";
  planExpiresAt: string | null;
  activePlanPaidAmount: number;
  activePlanBaseAmount: number;
  activePlanCurrency: PricingCurrency | null;
  pendingOrder: PendingOrderNotice | null;
  calibratedPxPerMm: number | null;
  userEmail: string | null;
  userName: string | null;
  period: "day" | "month";
  adsEnabled: boolean;
  coinsPerCheck: number;
  serverRemaining: number;
  countryCode: string | null;
  pricingCurrency: PricingCurrency;
}

const CALIBRATION_KEY = "prepress_calibration_px_mm";
export const GREEN_COIN_UNLOCK_COST = GREEN_COIN_REDEEM_COST;
export const GREEN_COINS_PER_CHECK = 3;
export const DAILY_FREE_LIMIT = 3;

export function getDefaultUsageState(): UsageState {
  return {
    dateKey: "",
    dailyChecksUsed: 0,
    dailyFreeLimit: DAILY_FREE_LIMIT,
    bonusCredits: 0,
    refillUnlocked: false,
    greenCoins: 0,
    totalChecksLifetime: 0,
    totalSheetsSaved: 0,
    planTier: "free",
    billingCycle: "monthly",
    planExpiresAt: null,
    activePlanPaidAmount: 0,
    activePlanBaseAmount: 0,
    activePlanCurrency: null,
    pendingOrder: null,
    calibratedPxPerMm: null,
    userEmail: null,
    userName: null,
    period: "day",
    adsEnabled: true,
    coinsPerCheck: 3,
    serverRemaining: DAILY_FREE_LIMIT,
    countryCode: null,
    pricingCurrency: "USD",
  };
}

export function loadCalibrationPxPerMm(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CALIBRATION_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 1 && n < 20 ? n : null;
  } catch {
    return null;
  }
}

export function saveCalibrationPxPerMm(pxPerMm: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CALIBRATION_KEY, String(pxPerMm));
  } catch {}
}

export function getRemainingChecks(state: UsageState): number {
  return Math.max(0, state.serverRemaining);
}

export function canRefillCredits(state: UsageState): {
  allowed: boolean;
  reason: string;
  remaining: number;
  limit: number;
} {
  const limit = state.dailyFreeLimit || DAILY_FREE_LIMIT;
  const remaining = Math.max(0, state.serverRemaining);
  if (remaining >= limit) {
    return {
      allowed: false,
      reason: `Your check balance is currently full (${remaining} available). Redeem coins once your balance drops below ${limit}.`,
      remaining,
      limit,
    };
  }
  return { allowed: true, reason: "", remaining, limit };
}

export function applyServerQuotaToUsage(
  prev: UsageState,
  server: {
    planTier: string;
    billingCycle?: "monthly" | "yearly";
    planExpiresAt?: string | null;
    activePlanPaidAmount?: number;
    activePlanBaseAmount?: number;
    activePlanCurrency?: PricingCurrency | null;
    pendingOrder?: PendingOrderNotice | null;
    period: "day" | "month";
    limit: number;
    used: number;
    bonusRuns: number;
    remaining: number;
    greenCoins: number;
    coinsPerCheck: number;
    adsEnabled: boolean;
    dayKey: string;
    email: string | null;
    name: string | null;
    countryCode?: string | null;
    pricingCurrency?: PricingCurrency;
  }
): UsageState {
  return {
    ...prev,
    dateKey: server.dayKey,
    planTier: normalizePlanTier(server.planTier),
    billingCycle: server.billingCycle === "yearly" ? "yearly" : "monthly",
    planExpiresAt: server.planExpiresAt ?? null,
    activePlanPaidAmount: Number(server.activePlanPaidAmount || 0),
    activePlanBaseAmount: Number(server.activePlanBaseAmount || 0),
    activePlanCurrency: server.activePlanCurrency ?? null,
    pendingOrder: server.pendingOrder ?? null,
    period: server.period,
    dailyFreeLimit: server.limit,
    dailyChecksUsed: server.used,
    bonusCredits: server.bonusRuns,
    serverRemaining: server.remaining,
    greenCoins: server.greenCoins,
    coinsPerCheck: server.coinsPerCheck,
    adsEnabled: server.adsEnabled,
    userEmail: server.email,
    userName: server.name,
    countryCode: server.countryCode ?? prev.countryCode,
    pricingCurrency: server.pricingCurrency ?? prev.pricingCurrency,
    refillUnlocked: server.remaining < server.limit,
  };
}
