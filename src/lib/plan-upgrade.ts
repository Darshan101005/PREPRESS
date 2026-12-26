import type { PlanTier, PricingCurrency } from "./plans";
import type { SiteSettings } from "./site-settings-types";

export type BillingCycle = "monthly" | "yearly";

export type PlanTransitionAction =
  | "upgrade"
  | "switch_to_yearly"
  | "renew"
  | "current"
  | "included"
  | "downgrade_blocked";

export interface ActivePlanState {
  planTier: PlanTier;
  billingCycle: BillingCycle;
  planExpiresAt: string | null;
  activePaidAmount: number;
  activeBaseAmount: number;
  activeCurrency: PricingCurrency | null;
}

export interface PlanTransitionDecision {
  action: PlanTransitionAction;
  allowed: boolean;
  buttonLabel: string;
  badgeLabel: string | null;
  reason: string | null;
  baseAmount: number;
  upgradeCredit: number;
  netUpgradePrice: number;
  remainingDays: number;
  totalTermDays: number;
  creditLabel: string | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const MONTHLY_RENEW_WINDOW_DAYS = 7;
export const YEARLY_RENEW_WINDOW_DAYS = 30;

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function getListPrice(
  planTier: "pro" | "business",
  billingCycle: BillingCycle,
  currency: PricingCurrency,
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

function formatExpiryShort(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(iso));
  } catch {
    return "";
  }
}

function tierRank(tier: PlanTier): number {
  if (tier === "business") return 2;
  if (tier === "pro") return 1;
  return 0;
}

export function evaluatePlanTransition(params: {
  current: ActivePlanState;
  targetPlan: "pro" | "business";
  targetBilling: BillingCycle;
  currency: PricingCurrency;
  pricing: SiteSettings["pricing"];
  nowMs?: number;
}): PlanTransitionDecision {
  const { current, targetPlan, targetBilling, currency, pricing } = params;
  const nowMs = params.nowMs ?? Date.now();
  const baseAmount = round2(Math.max(0, getListPrice(targetPlan, targetBilling, currency, pricing)));
  const targetPlanName = targetPlan === "business" ? "Business" : "Pro";
  const currentPlanName =
    current.planTier === "business" ? "Business" : current.planTier === "pro" ? "Pro" : "Starter";

  const hasExpiry = Boolean(current.planExpiresAt);
  const expMs = current.planExpiresAt ? Date.parse(current.planExpiresAt) : NaN;
  const isPaidActive =
    (current.planTier === "pro" || current.planTier === "business") &&
    (!hasExpiry || (Number.isFinite(expMs) && expMs > nowMs));

  if (!isPaidActive) {
    return {
      action: "upgrade",
      allowed: true,
      buttonLabel: `Upgrade to ${targetPlanName}`,
      badgeLabel: null,
      reason: null,
      baseAmount,
      upgradeCredit: 0,
      netUpgradePrice: baseAmount,
      remainingDays: 0,
      totalTermDays: 0,
      creditLabel: null,
    };
  }

  const curTier = current.planTier as "pro" | "business";
  const curCycle: BillingCycle = current.billingCycle === "yearly" ? "yearly" : "monthly";
  const totalTermDays = curCycle === "yearly" ? 365 : 30;
  const remainingMs = Number.isFinite(expMs) ? Math.max(0, expMs - nowMs) : 0;
  const remainingDays = Number.isFinite(expMs)
    ? Math.min(totalTermDays, Math.max(0, Math.ceil(remainingMs / DAY_MS)))
    : 0;
  const renewWindow = curCycle === "yearly" ? YEARLY_RENEW_WINDOW_DAYS : MONTHLY_RENEW_WINDOW_DAYS;
  const expText = formatExpiryShort(current.planExpiresAt);

  if (curTier === targetPlan && curCycle === targetBilling) {
    if (hasExpiry && remainingDays > 0 && remainingDays <= renewWindow) {
      return {
        action: "renew",
        allowed: true,
        buttonLabel: `Renew ${targetPlanName}`,
        badgeLabel: `Expires in ${remainingDays}d`,
        reason: null,
        baseAmount,
        upgradeCredit: 0,
        netUpgradePrice: baseAmount,
        remainingDays,
        totalTermDays,
        creditLabel: null,
      };
    }

    const altHint =
      curTier === "pro" && curCycle === "monthly"
        ? "Switch to Yearly or upgrade to Business."
        : curTier === "pro" && curCycle === "yearly"
          ? "Upgrade to Business Yearly anytime."
          : curTier === "business" && curCycle === "monthly"
            ? "Switch to Business Yearly anytime."
            : "You are already on our highest plan.";

    return {
      action: "current",
      allowed: false,
      buttonLabel: "Current Plan",
      badgeLabel: "Current Plan",
      reason: expText
        ? `You are already on ${currentPlanName} (${curCycle === "yearly" ? "Yearly" : "Monthly"}), active until ${expText}. ${altHint}`
        : `You are already on ${currentPlanName} (${curCycle === "yearly" ? "Yearly" : "Monthly"}). ${altHint}`,
      baseAmount,
      upgradeCredit: 0,
      netUpgradePrice: baseAmount,
      remainingDays,
      totalTermDays,
      creditLabel: null,
    };
  }

  if (tierRank(targetPlan) < tierRank(curTier)) {
    return {
      action: "included",
      allowed: false,
      buttonLabel: `Included in ${currentPlanName}`,
      badgeLabel: null,
      reason: expText
        ? `Your ${currentPlanName} plan is active until ${expText}. Downgrading to ${targetPlanName} is available after your current term ends.`
        : `Your ${currentPlanName} plan already includes all ${targetPlanName} features.`,
      baseAmount,
      upgradeCredit: 0,
      netUpgradePrice: baseAmount,
      remainingDays,
      totalTermDays,
      creditLabel: null,
    };
  }

  if (curCycle === "yearly" && targetBilling === "monthly") {
    const label =
      curTier === targetPlan
        ? `Included in ${currentPlanName} Yearly`
        : "Switch to Yearly to Upgrade";
    return {
      action: curTier === targetPlan ? "included" : "downgrade_blocked",
      allowed: false,
      buttonLabel: label,
      badgeLabel: null,
      reason:
        curTier === targetPlan
          ? `Your ${currentPlanName} Yearly plan is already active${expText ? ` until ${expText}` : ""}.`
          : `You are on ${currentPlanName} Yearly. Switch to the Yearly tab to upgrade to ${targetPlanName} Yearly with credit for your remaining term.`,
      baseAmount,
      upgradeCredit: 0,
      netUpgradePrice: baseAmount,
      remainingDays,
      totalTermDays,
      creditLabel: null,
    };
  }

  let upgradeCredit = 0;
  if (hasExpiry && remainingDays > 0 && current.activePaidAmount > 0) {
    const currentListInTargetCurrency = getListPrice(curTier, curCycle, currency, pricing);
    let paidBasisInTargetCurrency = 0;

    if (!current.activeCurrency || current.activeCurrency === currency) {
      paidBasisInTargetCurrency = Math.min(currentListInTargetCurrency, current.activePaidAmount);
    } else if (current.activeBaseAmount > 0) {
      const paidRatio = Math.min(1, current.activePaidAmount / current.activeBaseAmount);
      paidBasisInTargetCurrency = currentListInTargetCurrency * paidRatio;
    }

    const prorated = paidBasisInTargetCurrency * (remainingDays / totalTermDays);
    if (currency === "INR") {
      upgradeCredit = Math.floor(prorated + 1e-9);
    } else {
      upgradeCredit = Math.floor(prorated * 100 + 1e-9) / 100;
    }
    upgradeCredit = round2(Math.max(0, Math.min(baseAmount, upgradeCredit)));
  }

  const netUpgradePrice = round2(Math.max(0, baseAmount - upgradeCredit));
  const isSameTierToYearly = curTier === targetPlan && curCycle === "monthly" && targetBilling === "yearly";
  const buttonLabel = isSameTierToYearly
    ? "Upgrade to Yearly"
    : targetBilling === "yearly"
      ? `Upgrade to ${targetPlanName} Yearly`
      : `Upgrade to ${targetPlanName}`;

  const creditLabel =
    upgradeCredit > 0
      ? `${currentPlanName} ${curCycle === "yearly" ? "Yearly" : "Monthly"} credit (${remainingDays}d left)`
      : null;

  return {
    action: isSameTierToYearly ? "switch_to_yearly" : "upgrade",
    allowed: true,
    buttonLabel,
    badgeLabel: upgradeCredit > 0 ? "Credit Applied" : null,
    reason: null,
    baseAmount,
    upgradeCredit,
    netUpgradePrice,
    remainingDays,
    totalTermDays,
    creditLabel,
  };
}
