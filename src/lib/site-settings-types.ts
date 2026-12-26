import type { ToolSlug } from "./tools-catalog";

export interface ToolControlConfig {
  visible: boolean;
  proOnly: boolean;
}

export interface SiteSettings {
  site: {
    supportEmail: string;
    allowNewSignups: boolean;
    announcementEnabled: boolean;
    announcementText: string;
  };
  maintenance: {
    enabled: boolean;
    message: string;
    from: string;
    to: string;
  };
  pricing: {
    starterDailyChecks: number;
    proMonthlyChecks: number;
    businessMonthlyChecks: number;
    proPriceInr: number;
    proYearlyInr: number;
    businessPriceInr: number;
    businessYearlyInr: number;
    proPriceUsd: number;
    proYearlyUsd: number;
    businessPriceUsd: number;
    businessYearlyUsd: number;
    annualDiscountPercent: number;
  };
  coins: {
    freePerCheck: number;
    paidPerCheck: number;
    redeemCost: number;
    maxCheckoutCoinsMonthly: number;
    maxCheckoutCoinsYearly: number;
    coinValueInr: number;
    coinValueUsd: number;
  };
  payments: {
    dodo: {
      enabled: boolean;
      environment: "test_mode" | "live_mode";
      proProductId: string;
      businessProductId: string;
      testProducts: {
        proMonthly: string;
        proYearly: string;
        businessMonthly: string;
        businessYearly: string;
      };
      liveProducts: {
        proMonthly: string;
        proYearly: string;
        businessMonthly: string;
        businessYearly: string;
      };
    };
    disabledMessage: string;
  };
  tools: Record<ToolSlug, ToolControlConfig>;
  legal: {
    privacyMarkdown: string;
    termsMarkdown: string;
    refundMarkdown: string;
  };
}

export const DEFAULT_PRIVACY_MARKDOWN = `# Privacy Policy

Effective Date: 2026

## 1. Local Document Processing Guarantee

When you select or drop a PDF, Microsoft Word (.docx), or image file inside Prepress, all rendering, margin inspection, CMYK soft-proofing, blank-page detection, and Auto-Fix generation execute strictly inside your local browser memory. Your document bytes are never uploaded to Prepress servers, never stored, and never shared with third-party AI or cloud storage services.

## 2. Camera Access (Optional Scale Overlay)

If you launch the optional Camera Paper Overlay inside Studio, Prepress requests live camera access strictly to project your sheet proportions over your physical workspace. Video frames are never recorded or transmitted off your device, and the stream stops immediately when you leave the tab or stop the camera.

## 3. Account Data, Security Logs & Quota Verification

To enforce fair daily and monthly usage allowances and protect your account against unauthorized sign-ins, Prepress stores your verified email address, hashed password or linked Google identity, check usage counts, Green Coins transaction ledger, and session security metadata (IP address, browser device label, approximate city/country, and local timezone).

## 4. Payments & Plans

Paid Pro and Business plans are processed as one-time payments (no automatic recurring charges or autopay) through our configured checkout provider (Dodo Payments). Prepress never collects or stores raw payment card numbers.

## 5. Contact & Data Requests

For privacy questions or account deletion requests, email **support@tryprepress.xyz**.`;

export const DEFAULT_TERMS_MARKDOWN = `# Terms of Service

Effective Date: 2026

## 1. Service Scope & Print Verification

Prepress provides browser-local print preflight diagnostics, binding-clearance visualization, CMYK separation tools, physical scale references, and print-ready PDF/image exports based on ISO 216, ANSI, and commercial press standards. Because physical printer rollers, tray skew, and print-shop RIP settings vary, always review your exported file and verify a single proof sheet before committing to large print runs.

## 2. Document Ownership

You retain 100% ownership and copyright of every document and photograph you inspect with Prepress. Because files stay inside your browser, Prepress claims no rights over your work.

## 3. Plans, Check Quotas & Green Coins

- **Starter (Free):** Includes daily verified checks, core Studio views, and free utility tools. Supported by non-intrusive advertisements.
- **Pro & Business:** One-time monthly or yearly plans with no autopay, higher monthly check allowances, ad-free workspaces, higher Green Coins earn rates per check, and full access to commercial prepress tools.
- **Green Coins:** In-app usage rewards earned on verified checks and redeemable for additional checks. Green Coins carry no monetary value and are non-transferable.

## 4. Acceptable Use

Attempting to bypass daily quotas, automate bulk abuse, or interfere with platform security may result in device or account suspension.

## 5. Contact

Questions regarding these terms can be sent to **support@tryprepress.xyz**.`;

export const DEFAULT_REFUND_MARKDOWN = `# Refund Policy

Effective Date: 2026

## 1. No Autopay & Transparent Billing

All paid Prepress plans (Monthly and Yearly) are one-time term payments with **no automatic renewal or autopay**. You are never billed unexpectedly, and you choose when to renew once your active term expires.

## 2. Refund Eligibility & Usage Threshold (10% Rule)

We gladly honor refunds for valid reasons when your service usage stays within our fair usage limit:

- **Full Refund (Within 10% Usage):** If you have used **10% or less** of your plan's included check allowance and submit a valid refund request within the eligible window, you are eligible for a full refund.
- **More Than 10% Usage:** If you have already consumed **more than 10%** of your plan's included services before submitting a claim, a full refund cannot be issued. Depending on your remaining unused allowance and circumstances, our team may either decline the request or issue a **partial refund** at our discretion.

## 3. Refund Request Window

- **Monthly Plans:** Refund requests must be submitted within **7 days** of purchase (subject to the 10% usage threshold above).
- **Yearly Plans:** Refund requests may be submitted within **30 days** of purchase (subject to the 10% usage threshold above).

## 4. Processing Timeline

Once your refund request is reviewed and approved, refunds are processed within **7 business working days** back to your original payment method. Actual bank or card settlement times may vary depending on your financial institution.

## 5. How to Request a Refund

To submit a refund request, email **support@tryprepress.xyz** from your registered account email address with your payment reference ID and a brief explanation of your reason. Our support team will review your account usage and respond promptly.`;

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  site: {
    supportEmail: "support@tryprepress.xyz",
    allowNewSignups: true,
    announcementEnabled: false,
    announcementText: "",
  },
  maintenance: {
    enabled: false,
    message:
      "We are performing scheduled upgrades to keep Prepress fast and reliable. Please check back in a few minutes.",
    from: "",
    to: "",
  },
  pricing: {
    starterDailyChecks: 3,
    proMonthlyChecks: 500,
    businessMonthlyChecks: 1000,
    proPriceInr: 49,
    proYearlyInr: 469,
    businessPriceInr: 99,
    businessYearlyInr: 949,
    proPriceUsd: 2,
    proYearlyUsd: 19,
    businessPriceUsd: 5,
    businessYearlyUsd: 48,
    annualDiscountPercent: 20,
  },
  coins: {
    freePerCheck: 3,
    paidPerCheck: 5,
    redeemCost: 15,
    maxCheckoutCoinsMonthly: 10,
    maxCheckoutCoinsYearly: 50,
    coinValueInr: 1,
    coinValueUsd: 0.01,
  },
  payments: {
    dodo: {
      enabled: false,
      environment: "test_mode",
      proProductId: "",
      businessProductId: "",
      testProducts: {
        proMonthly: "",
        proYearly: "",
        businessMonthly: "",
        businessYearly: "",
      },
      liveProducts: {
        proMonthly: "",
        proYearly: "",
        businessMonthly: "",
        businessYearly: "",
      },
    },
    disabledMessage:
      "Online plan upgrades are currently paused while checkout is being configured. Please check back shortly.",
  },
  tools: {
    "rgb-to-cmyk": { visible: true, proOnly: true },
    "ink-coverage": { visible: true, proOnly: true },
    "dpi-checker": { visible: true, proOnly: false },
    "bleed-crop-marks": { visible: true, proOnly: true },
    "packaging-dieline": { visible: true, proOnly: true },
    "spine-calculator": { visible: true, proOnly: false },
    "booklet-imposition": { visible: true, proOnly: true },
    "grayscale-k-black": { visible: true, proOnly: true },
  },
  legal: {
    privacyMarkdown: DEFAULT_PRIVACY_MARKDOWN,
    termsMarkdown: DEFAULT_TERMS_MARKDOWN,
    refundMarkdown: DEFAULT_REFUND_MARKDOWN,
  },
};

export interface ComputedPlanPrice {
  symbol: string;
  monthlyDisplay: string;
  yearlyTotalDisplay: string;
  yearlyPerMonthDisplay: string;
  savingsAmountDisplay: string;
  discountPercent: number;
}

function fmtAmount(n: number): string {
  const clean = Number(n.toFixed(2));
  if (Number.isInteger(clean)) return clean.toLocaleString("en-IN");
  return clean.toFixed(2);
}

export function computePlanPricing(
  plan: "free" | "pro" | "business",
  currency: "INR" | "USD",
  pricing: SiteSettings["pricing"]
): ComputedPlanPrice {
  const symbol = currency === "INR" ? "₹" : "$";
  if (plan === "free") {
    return {
      symbol,
      monthlyDisplay: `${symbol}0`,
      yearlyTotalDisplay: `${symbol}0`,
      yearlyPerMonthDisplay: `${symbol}0`,
      savingsAmountDisplay: `${symbol}0`,
      discountPercent: 0,
    };
  }

  if (currency === "INR") {
    const monthly = plan === "pro" ? pricing.proPriceInr : pricing.businessPriceInr;
    const yearlyTotal = plan === "pro" ? pricing.proYearlyInr : pricing.businessYearlyInr;
    const yearlyPerMonth = Math.round(yearlyTotal / 12);
    const fullYear = monthly * 12;
    const savings = Math.max(0, fullYear - yearlyTotal);
    const discountPercent =
      fullYear > 0 ? Math.max(0, Math.round((savings / fullYear) * 100)) : 0;

    return {
      symbol,
      monthlyDisplay: `${symbol}${fmtAmount(monthly)}`,
      yearlyTotalDisplay: `${symbol}${fmtAmount(yearlyTotal)}`,
      yearlyPerMonthDisplay: `~${symbol}${fmtAmount(yearlyPerMonth)}`,
      savingsAmountDisplay: `${symbol}${fmtAmount(savings)}`,
      discountPercent,
    };
  }

  const monthly = plan === "pro" ? pricing.proPriceUsd : pricing.businessPriceUsd;
  const yearlyTotal = plan === "pro" ? pricing.proYearlyUsd : pricing.businessYearlyUsd;
  const yearlyPerMonth = Number((yearlyTotal / 12).toFixed(2));
  const fullYear = monthly * 12;
  const savings = Math.max(0, Number((fullYear - yearlyTotal).toFixed(2)));
  const discountPercent =
    fullYear > 0 ? Math.max(0, Math.round((savings / fullYear) * 100)) : 0;

  return {
    symbol,
    monthlyDisplay: `${symbol}${fmtAmount(monthly)}`,
    yearlyTotalDisplay: `${symbol}${fmtAmount(yearlyTotal)}`,
    yearlyPerMonthDisplay: `${symbol}${fmtAmount(yearlyPerMonth)}`,
    savingsAmountDisplay: `${symbol}${fmtAmount(savings)}`,
    discountPercent,
  };
}

export function mergeSiteSettings(
  stored?: Partial<SiteSettings> | null
): SiteSettings {
  const s = stored || {};
  const tools = { ...DEFAULT_SITE_SETTINGS.tools };
  if (s.tools) {
    (Object.keys(tools) as ToolSlug[]).forEach((slug) => {
      if (s.tools?.[slug]) {
        tools[slug] = { ...tools[slug], ...s.tools[slug] };
      }
    });
  }
  return {
    site: { ...DEFAULT_SITE_SETTINGS.site, ...(s.site || {}) },
    maintenance: { ...DEFAULT_SITE_SETTINGS.maintenance, ...(s.maintenance || {}) },
    pricing: { ...DEFAULT_SITE_SETTINGS.pricing, ...(s.pricing || {}) },
    coins: { ...DEFAULT_SITE_SETTINGS.coins, ...(s.coins || {}) },
    payments: {
      disabledMessage:
        s.payments?.disabledMessage ?? DEFAULT_SITE_SETTINGS.payments.disabledMessage,
      dodo: {
        ...DEFAULT_SITE_SETTINGS.payments.dodo,
        ...(s.payments?.dodo || {}),
        testProducts: {
          ...DEFAULT_SITE_SETTINGS.payments.dodo.testProducts,
          ...(s.payments?.dodo?.testProducts || {}),
        },
        liveProducts: {
          ...DEFAULT_SITE_SETTINGS.payments.dodo.liveProducts,
          ...(s.payments?.dodo?.liveProducts || {}),
        },
      },
    },
    tools,
    legal: { ...DEFAULT_SITE_SETTINGS.legal, ...(s.legal || {}) },
  };
}

export function isMaintenanceActiveNow(
  maintenance: SiteSettings["maintenance"],
  nowMs = Date.now()
): boolean {
  if (!maintenance.enabled) return false;
  const fromMs = maintenance.from ? Date.parse(maintenance.from) : NaN;
  const toMs = maintenance.to ? Date.parse(maintenance.to) : NaN;
  if (Number.isFinite(fromMs) && nowMs < fromMs) return false;
  if (Number.isFinite(toMs) && nowMs > toMs) return false;
  return true;
}
