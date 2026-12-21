import type { ToolSlug } from "./tools-catalog";

export type PlanTier = "free" | "pro" | "business";
export type PricingCurrency = "INR" | "USD";

export interface PlanSpec {
  id: PlanTier;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  monthlyPriceUsd: number;
  annualDiscountPercent: number;
  includedChecks: number;
  checkPeriod: "day" | "month";
  coinsPerCheck: number;
  coinsToRedeemOneCheck: number;
  adsEnabled: boolean;
  allToolsUnlocked: boolean;
  highlights: string[];
}

export const GREEN_COIN_REDEEM_COST = 15;

export const PRO_LOCKED_TOOLS = new Set<ToolSlug>([
  "rgb-to-cmyk",
  "ink-coverage",
  "bleed-crop-marks",
  "packaging-dieline",
  "booklet-imposition",
  "grayscale-k-black",
]);

export function isToolLockedForTier(slug: ToolSlug, tier: PlanTier): boolean {
  if (tier === "pro" || tier === "business") return false;
  return PRO_LOCKED_TOOLS.has(slug);
}

export const PLAN_SPECS: Record<PlanTier, PlanSpec> = {
  free: {
    id: "free",
    name: "Starter",
    tagline: "Essential browser-local preflight for everyday students and quick document checks.",
    monthlyPriceInr: 0,
    monthlyPriceUsd: 0,
    annualDiscountPercent: 0,
    includedChecks: 3,
    checkPeriod: "day",
    coinsPerCheck: 3,
    coinsToRedeemOneCheck: GREEN_COIN_REDEEM_COST,
    adsEnabled: true,
    allToolsUnlocked: false,
    highlights: [
      "3 verified document or photo checks per day",
      "Earn +3 Green Coins per check, redeem 15 coins for +1 check",
      "Document Studio & Photo Lab with 2D Blueprint, 3D Book, and 1:1 Ruler",
      "Free access to DPI Checker and Book Spine Calculator",
      "All 8 printer profiles + Custom mm margins",
      "Ad-supported free experience",
    ],
  },
  pro: {
    id: "pro",
    name: "Pro",
    tagline: "Ad-free commercial prepress workspace for freelancers, studios, and heavy thesis work.",
    monthlyPriceInr: 49,
    monthlyPriceUsd: 2,
    annualDiscountPercent: 10,
    includedChecks: 500,
    checkPeriod: "month",
    coinsPerCheck: 5,
    coinsToRedeemOneCheck: GREEN_COIN_REDEEM_COST,
    adsEnabled: false,
    allToolsUnlocked: true,
    highlights: [
      "500 checks per month across Studio and every Prepress tool",
      "Zero advertisements anywhere on the platform",
      "Earn +5 Green Coins per check, redeem 15 coins for +1 additional check",
      "Full access to all 8 commercial Prepress tools unlocked",
      "DeviceCMYK conversion, TAC heatmaps, Mirror-Bleed, and Booklet Imposition",
      "Optional extra checks via Green Coins or sponsor unlock if monthly quota runs out",
    ],
  },
  business: {
    id: "business",
    name: "Business",
    tagline: "High-volume press-ready production suite for print shops, agencies, and packaging teams.",
    monthlyPriceInr: 99,
    monthlyPriceUsd: 5,
    annualDiscountPercent: 10,
    includedChecks: 1000,
    checkPeriod: "month",
    coinsPerCheck: 5,
    coinsToRedeemOneCheck: GREEN_COIN_REDEEM_COST,
    adsEnabled: false,
    allToolsUnlocked: true,
    highlights: [
      "1,000 checks per month for high-volume print counters and teams",
      "Zero advertisements anywhere on the platform",
      "Earn +5 Green Coins per check, redeem 15 coins for +1 additional check",
      "Every commercial Prepress tool unlocked including Packaging & EAN-13 Barcodes",
      "FOGRA39 / FOGRA52 / SWOP / GRACoL CMYK separation and Pure-K export",
      "Priority print-shop presets, custom caliper profiles, and audit ledger",
    ],
  },
};

export function formatPlanPricing(
  tier: PlanTier,
  currency: PricingCurrency,
  annual: boolean
): {
  symbol: string;
  displayPrice: string;
  annualTotal: string;
  monthlyRaw: number;
} {
  const spec = PLAN_SPECS[tier];
  const symbol = currency === "INR" ? "₹" : "$";
  const monthly = currency === "INR" ? spec.monthlyPriceInr : spec.monthlyPriceUsd;
  if (monthly === 0) {
    return { symbol, displayPrice: `${symbol}0`, annualTotal: `${symbol}0`, monthlyRaw: 0 };
  }
  const factor = 1 - spec.annualDiscountPercent / 100;
  const discountedMonthly = Number((monthly * factor).toFixed(2));
  const annualSum = Number((monthly * 12 * factor).toFixed(2));

  const formatNum = (n: number) =>
    Number.isInteger(n) ? String(n) : n.toFixed(2);

  return {
    symbol,
    displayPrice: `${symbol}${annual ? formatNum(discountedMonthly) : formatNum(monthly)}`,
    annualTotal: `${symbol}${formatNum(annualSum)}`,
    monthlyRaw: monthly,
  };
}

export function normalizePlanTier(raw?: string | null): PlanTier {
  if (raw === "pro" || raw === "student") return "pro";
  if (raw === "business" || raw === "printshop") return "business";
  return "free";
}
