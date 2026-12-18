"use client";

export type PlanTier = "free" | "student" | "printshop";

export interface UsageState {
  dateKey: string;
  dailyChecksUsed: number;
  dailyFreeLimit: number;
  bonusCredits: number;
  greenCoins: number;
  totalChecksLifetime: number;
  totalSheetsSaved: number;
  totalCo2SavedGrams: number;
  totalWaterSavedLiters: number;
  planTier: PlanTier;
  calibratedPxPerMm: number | null;
}

const STORAGE_KEY = "prepress_workspace_state_v1";
export const GREEN_COIN_UNLOCK_COST = 30;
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
    greenCoins: 45, // Welcome Eco Bonus so new users can experience Green Coins immediately
    totalChecksLifetime: 0,
    totalSheetsSaved: 0,
    totalCo2SavedGrams: 0,
    totalWaterSavedLiters: 0,
    planTier: "free",
    calibratedPxPerMm: null,
  };
}

export function loadUsageState(): UsageState {
  if (typeof window === "undefined") return getDefaultUsageState();
  const today = getTodayKey();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...getDefaultUsageState(), dateKey: today };
    const parsed = JSON.parse(raw) as Partial<UsageState>;
    const base = getDefaultUsageState();
    const merged: UsageState = {
      ...base,
      ...parsed,
    };
    // Reset daily trial counter automatically on a new day
    if (merged.dateKey !== today) {
      merged.dateKey = today;
      merged.dailyChecksUsed = 0;
    }
    return merged;
  } catch {
    return { ...getDefaultUsageState(), dateKey: today };
  }
}

export function saveUsageState(state: UsageState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota issues
  }
}

export function getRemainingChecks(state: UsageState): number {
  if (state.planTier !== "free") return 9999;
  const freeLeft = Math.max(0, state.dailyFreeLimit - state.dailyChecksUsed);
  return freeLeft + state.bonusCredits;
}

export function consumeCheckAndReward(
  state: UsageState,
  eco: { sheetsAtRisk: number; greenCoinsReward: number; co2SavedGrams: number; waterSavedLiters: number }
): UsageState {
  const next = { ...state, dateKey: getTodayKey() };
  if (next.planTier === "free") {
    if (next.dailyChecksUsed < next.dailyFreeLimit) {
      next.dailyChecksUsed += 1;
    } else if (next.bonusCredits > 0) {
      next.bonusCredits -= 1;
    }
  }
  next.totalChecksLifetime += 1;
  next.greenCoins += eco.greenCoinsReward;
  next.totalSheetsSaved += eco.sheetsAtRisk;
  next.totalCo2SavedGrams += eco.co2SavedGrams;
  next.totalWaterSavedLiters = Number((next.totalWaterSavedLiters + eco.waterSavedLiters).toFixed(1));
  saveUsageState(next);
  return next;
}

export function spendGreenCoinsForCredit(state: UsageState): UsageState | null {
  if (state.greenCoins < GREEN_COIN_UNLOCK_COST) return null;
  const next: UsageState = {
    ...state,
    greenCoins: state.greenCoins - GREEN_COIN_UNLOCK_COST,
    bonusCredits: state.bonusCredits + 1,
  };
  saveUsageState(next);
  return next;
}

export function grantAdRewardCredit(state: UsageState): UsageState {
  const next: UsageState = {
    ...state,
    bonusCredits: state.bonusCredits + 1,
  };
  saveUsageState(next);
  return next;
}

export function formatTreesSaved(sheetsSaved: number): string {
  // ~8,333 sheets of standard 80 GSM office paper = 1 mature tree
  const trees = sheetsSaved / 8333;
  if (trees < 0.001 && sheetsSaved > 0) return "0.001";
  return trees.toFixed(3);
}
