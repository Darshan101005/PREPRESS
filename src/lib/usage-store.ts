"use client";

export type PlanTier = "free" | "student" | "printshop";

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
  calibratedPxPerMm: number | null;
  userEmail: string | null;
}

const STORAGE_KEY = "prepress_workspace_state_v2";
export const GREEN_COIN_UNLOCK_COST = 15;
export const GREEN_COINS_PER_CHECK = 3;
export const DAILY_FREE_LIMIT = 3;

function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function getDefaultUsageState(): UsageState {
  return {
    dateKey: "",
    dailyChecksUsed: 0,
    dailyFreeLimit: DAILY_FREE_LIMIT,
    bonusCredits: 0,
    refillUnlocked: false,
    greenCoins: 15,
    totalChecksLifetime: 0,
    totalSheetsSaved: 0,
    planTier: "free",
    calibratedPxPerMm: null,
    userEmail: null,
  };
}

function normalizeUsageCredits(state: UsageState): UsageState {
  const limit = state.dailyFreeLimit || DAILY_FREE_LIMIT;
  const clampedUsed = Math.max(0, Math.min(limit, state.dailyChecksUsed));
  const freeLeft = Math.max(0, limit - clampedUsed);
  const maxBonus = Math.max(0, limit - freeLeft);
  const clampedBonus = Math.max(0, Math.min(maxBonus, state.bonusCredits));
  const remaining = freeLeft + clampedBonus;
  const refillUnlocked =
    remaining === 0 ? true : remaining >= limit ? false : Boolean(state.refillUnlocked);
  return {
    ...state,
    dailyFreeLimit: limit,
    dailyChecksUsed: clampedUsed,
    bonusCredits: clampedBonus,
    refillUnlocked,
  };
}

const LOCAL_DEV_COIN_SEED_KEY = "prepress_local_seed_1000_v1";

export function loadUsageState(): UsageState {
  if (typeof window === "undefined") return getDefaultUsageState();
  const today = getTodayKey();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<UsageState>) : {};
    const merged: UsageState = {
      ...getDefaultUsageState(),
      ...parsed,
    };
    if (merged.dateKey !== today) {
      merged.dateKey = today;
      merged.dailyChecksUsed = 0;
      merged.bonusCredits = 0;
      merged.refillUnlocked = false;
    }

    const isLocalhost =
      window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (isLocalhost && !window.localStorage.getItem(LOCAL_DEV_COIN_SEED_KEY)) {
      merged.greenCoins = Math.max(merged.greenCoins, 1000);
      merged.dailyChecksUsed = 0;
      merged.bonusCredits = 0;
      merged.refillUnlocked = false;
      const seeded = normalizeUsageCredits(merged);
      window.localStorage.setItem(LOCAL_DEV_COIN_SEED_KEY, "1");
      saveUsageState(seeded);
      return seeded;
    }

    return normalizeUsageCredits(merged);
  } catch {
    return { ...getDefaultUsageState(), dateKey: today };
  }
}

export function saveUsageState(state: UsageState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
  }
}

export function getRemainingChecks(state: UsageState): number {
  if (state.planTier !== "free") return 9999;
  const limit = state.dailyFreeLimit || DAILY_FREE_LIMIT;
  const freeLeft = Math.max(0, limit - state.dailyChecksUsed);
  return Math.min(limit, freeLeft + Math.max(0, state.bonusCredits));
}

export function canRefillCredits(state: UsageState): {
  allowed: boolean;
  reason: string;
  remaining: number;
  limit: number;
} {
  const limit = state.dailyFreeLimit || DAILY_FREE_LIMIT;
  if (state.planTier !== "free") {
    return {
      allowed: false,
      reason: "Your active plan already includes unlimited runs.",
      remaining: 9999,
      limit,
    };
  }
  const remaining = getRemainingChecks(state);
  if (remaining >= limit) {
    return {
      allowed: false,
      reason: `Credits are full (${limit}/${limit}). Use all ${limit} runs to unlock refill again.`,
      remaining,
      limit,
    };
  }
  if (remaining === 0 || state.refillUnlocked) {
    return { allowed: true, reason: "", remaining, limit };
  }
  return {
    allowed: false,
    reason: `Use your remaining ${remaining}/${limit} run${remaining === 1 ? "" : "s"} first — refill unlocks at 0/${limit}.`,
    remaining,
    limit,
  };
}

export function consumeCheckAndReward(
  state: UsageState,
  reward: { sheetsAtRisk: number; greenCoinsReward: number }
): UsageState {
  const next = normalizeUsageCredits({ ...state, dateKey: getTodayKey() });
  if (next.planTier === "free") {
    if (next.dailyChecksUsed < next.dailyFreeLimit) {
      next.dailyChecksUsed += 1;
    } else if (next.bonusCredits > 0) {
      next.bonusCredits -= 1;
    }
    const remainingAfter = getRemainingChecks(next);
    next.refillUnlocked = remainingAfter === 0;
  }
  next.totalChecksLifetime += 1;
  next.greenCoins += GREEN_COINS_PER_CHECK;
  next.totalSheetsSaved += reward.sheetsAtRisk;
  saveUsageState(next);
  return next;
}

export function spendGreenCoinsForCredit(state: UsageState): UsageState | null {
  const refill = canRefillCredits(state);
  if (!refill.allowed) return null;
  if (state.greenCoins < GREEN_COIN_UNLOCK_COST) return null;

  const next = normalizeUsageCredits({
    ...state,
    greenCoins: state.greenCoins - GREEN_COIN_UNLOCK_COST,
    bonusCredits: state.bonusCredits + 1,
    refillUnlocked: true,
  });
  const remainingAfter = getRemainingChecks(next);
  next.refillUnlocked = remainingAfter < next.dailyFreeLimit;
  saveUsageState(next);
  return next;
}

export function grantAdRewardCredit(state: UsageState): UsageState | null {
  const refill = canRefillCredits(state);
  if (!refill.allowed) return null;

  const next = normalizeUsageCredits({
    ...state,
    bonusCredits: state.bonusCredits + 1,
    refillUnlocked: true,
  });
  const remainingAfter = getRemainingChecks(next);
  next.refillUnlocked = remainingAfter < next.dailyFreeLimit;
  saveUsageState(next);
  return next;
}
