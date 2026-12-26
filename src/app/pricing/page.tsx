"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, CheckCircle2, Clock, Lock, Minus, Rocket, ShieldCheck } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { usePrepress } from "@/context/prepress-context";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { PLAN_SPECS } from "@/lib/plans";
import { computePlanPricing } from "@/lib/site-settings-types";
import { ActivePlanState, evaluatePlanTransition } from "@/lib/plan-upgrade";
import { formatCurrencyAmount } from "@/lib/payment-format";
import {
  CheckoutStatusModal,
  PricingCheckoutModal,
} from "@/components/pricing-checkout-modal";

export default function PricingPage() {
  const { usage, hydrated, siteSettings, settingsLoaded, refreshServerUsage } = usePrepress();
  const [annual, setAnnual] = useState(false);
  const [checkoutPlan, setCheckoutPlan] = useState<"pro" | "business" | null>(null);
  const [statusOrderRef, setStatusOrderRef] = useState<string | null>(null);
  const [statusCancelled, setStatusCancelled] = useState(false);
  const [banner, setBanner] = useState<{ type: "ok" | "warn"; text: string } | null>(null);
  const [autoUpgradeIntent, setAutoUpgradeIntent] = useState<{
    plan: "pro" | "business";
    billing: "monthly" | "yearly";
  } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ck = params.get("checkout");
    const order = params.get("order");
    if (order && (ck === "return" || ck === "success" || ck === "cancelled")) {
      setStatusOrderRef(order);
      setStatusCancelled(ck === "cancelled");
      return;
    }
    const upg = params.get("upgrade");
    const bil = params.get("billing");
    if (upg === "pro" || upg === "business") {
      const nextBilling = bil === "yearly" ? "yearly" : "monthly";
      setAnnual(nextBilling === "yearly");
      setAutoUpgradeIntent({ plan: upg, billing: nextBilling });
    }
  }, []);

  useEffect(() => {
    if (!autoUpgradeIntent || !hydrated || !settingsLoaded) return;
    if (usage.userEmail && siteSettings.payments.dodo.enabled && !usage.pendingOrder) {
      setCheckoutPlan(autoUpgradeIntent.plan);
    }
    setAutoUpgradeIntent(null);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("upgrade");
      url.searchParams.delete("billing");
      window.history.replaceState({}, "", url.toString());
    }
  }, [autoUpgradeIntent, hydrated, settingsLoaded, usage.userEmail, usage.pendingOrder, siteSettings.payments.dodo.enabled]);

  const ready = hydrated && settingsLoaded;
  const currency = usage.pricingCurrency;
  const p = siteSettings.pricing;
  const c = siteSettings.coins;
  const dodoEnabled = siteSettings.payments.dodo.enabled;

  const starterPricing = computePlanPricing("free", currency, p);
  const proPricing = computePlanPricing("pro", currency, p);
  const bizPricing = computePlanPricing("business", currency, p);
  const maxYearlyDiscount = Math.max(proPricing.discountPercent, bizPricing.discountPercent);
  const yearlyBadgeLabel =
    proPricing.discountPercent === bizPricing.discountPercent
      ? `Save ${proPricing.discountPercent}%`
      : `Up to ${maxYearlyDiscount}% off`;

  const activePlanState: ActivePlanState = {
    planTier: usage.planTier,
    billingCycle: usage.billingCycle,
    planExpiresAt: usage.planExpiresAt,
    activePaidAmount: usage.activePlanPaidAmount,
    activeBaseAmount: usage.activePlanBaseAmount,
    activeCurrency: usage.activePlanCurrency,
  };
  const selectedBilling = annual ? "yearly" : "monthly";
  const proDecision = evaluatePlanTransition({
    current: activePlanState,
    targetPlan: "pro",
    targetBilling: selectedBilling,
    currency,
    pricing: p,
  });
  const bizDecision = evaluatePlanTransition({
    current: activePlanState,
    targetPlan: "business",
    targetBilling: selectedBilling,
    currency,
    pricing: p,
  });
  const isPaidActive =
    (usage.planTier === "pro" || usage.planTier === "business") &&
    (!usage.planExpiresAt || Date.parse(usage.planExpiresAt) > Date.now());
  const formatExpShort = (iso: string | null) => {
    if (!iso) return "";
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(iso));
    } catch {
      return "";
    }
  };
  const activeExpText = formatExpShort(usage.planExpiresAt);

  const pendingOrder = usage.pendingOrder;
  const hasPendingOrder = Boolean(pendingOrder);
  const pendingRemainingMin = pendingOrder?.expiresAt
    ? Math.max(1, Math.ceil((Date.parse(pendingOrder.expiresAt) - Date.now()) / 60_000))
    : null;

  const handleCheckout = (plan: "pro" | "business") => {
    if (pendingOrder) {
      setStatusCancelled(false);
      setStatusOrderRef(pendingOrder.orderRef);
      return;
    }
    const decision = plan === "business" ? bizDecision : proDecision;
    if (!decision.allowed) {
      if (decision.reason) {
        setBanner({ type: "warn", text: decision.reason });
      }
      return;
    }
    const disabledNotice = (siteSettings.payments.disabledMessage || "").trim();
    if (!dodoEnabled) {
      if (disabledNotice) {
        setBanner({ type: "warn", text: disabledNotice });
      }
      return;
    }
    setBanner(null);
    setCheckoutPlan(plan);
  };

  const comparisonRows = [
    { feature: "Browser-Private Local Processing", free: true, pro: true, business: true },
    {
      feature: "Included Preflight Checks",
      free: `${p.starterDailyChecks} / day`,
      pro: `${p.proMonthlyChecks.toLocaleString()} / month`,
      business: `${p.businessMonthlyChecks.toLocaleString()} / month`,
    },
    {
      feature: "Green Coins Earned per Check",
      free: `+${c.freePerCheck} coins`,
      pro: `+${c.paidPerCheck} coins`,
      business: `+${c.paidPerCheck} coins`,
    },
    {
      feature: `Redeem ${c.redeemCost} Green Coins for +1 Extra Check`,
      free: true,
      pro: true,
      business: true,
    },
    { feature: "Ad-Free Workspace Everywhere", free: false, pro: true, business: true },
    {
      feature: "Document & Photo Lab Studio (2D, 3D Book, 3D Desk, 1:1 Ruler)",
      free: true,
      pro: true,
      business: true,
    },
    { feature: "8 Printer Profiles + Custom mm Margins", free: true, pro: true, business: true },
    { feature: "All Commercial Prepress Tools Unlocked", free: false, pro: true, business: true },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1">
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-12 pb-10 sm:pt-16">
          <div className="max-w-2xl mx-auto text-center space-y-4">
            <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#ea580c]">
              TRANSPARENT PLANS
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.035em] leading-[1.06] text-[#1d352a]">
              Simple plans built for everyday print checks and commercial shops.
            </h1>
            <p className="text-base text-[#52685d] leading-relaxed">
              Start free with {p.starterDailyChecks} verified checks per day. Upgrade to Pro or Business for ad-free commercial prepress, up to {p.businessMonthlyChecks.toLocaleString()} monthly checks, +{c.paidPerCheck} Green Coins per check, and full tool access.
            </p>

            <div className="inline-flex items-center gap-1 rounded-full bg-white border border-[#dce7d8] p-1.5 shadow-xs mt-2">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                  !annual ? "bg-[#16a34a] text-white shadow-xs" : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
                  annual ? "bg-[#ea580c] text-white shadow-xs" : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                <span>Yearly</span>
                <span
                  className={`font-measure text-[11px] px-2 py-0.5 rounded-full font-bold transition-colors ${
                    annual ? "bg-white/20 text-white" : "bg-[#ffedd5] text-[#9a3412]"
                  }`}
                >
                  {yearlyBadgeLabel}
                </span>
              </button>
            </div>
          </div>

          {ready && pendingOrder && (
            <div className="max-w-3xl mx-auto mt-6 rounded-2xl bg-[#fffbeb] border border-[#fde68a] px-5 py-4 text-xs sm:text-sm text-[#92400e] flex flex-wrap items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-start gap-2.5 min-w-0">
                <Clock className="size-4 text-[#d97706] shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <div className="font-bold text-[#78350f]">
                    Payment in progress ({pendingOrder.orderRef} ·{" "}
                    {pendingOrder.planTier === "business" ? "Business" : "Pro"}{" "}
                    {pendingOrder.billingCycle === "yearly" ? "Yearly" : "Monthly"} ·{" "}
                    {formatCurrencyAmount(pendingOrder.finalAmount, pendingOrder.currency)})
                  </div>
                  <p className="text-xs text-[#92400e]">
                    To prevent double payments, starting another checkout is paused until this order completes, is cancelled, or expires
                    {pendingRemainingMin ? ` (in ~${pendingRemainingMin} min)` : ""}.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {pendingOrder.checkoutUrl && (
                  <a
                    href={pendingOrder.checkoutUrl}
                    className="inline-flex items-center justify-center h-8 px-4 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-xs shadow-2xs"
                  >
                    Resume Checkout →
                  </a>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setStatusCancelled(false);
                    setStatusOrderRef(pendingOrder.orderRef);
                  }}
                  className="rounded-full border-[#f59e0b] bg-white hover:bg-[#fef3c7] text-[#92400e] font-bold text-xs shrink-0"
                >
                  Check Status
                </Button>
              </div>
            </div>
          )}

          {!dodoEnabled && ready && siteSettings.payments.disabledMessage.trim() && (
            <div className="max-w-3xl mx-auto mt-6 rounded-xl bg-[#fff5eb] border border-[#fdba74] px-4 py-3 text-xs sm:text-sm text-[#9a3412] flex items-center gap-2.5">
              <AlertTriangle className="size-4 text-[#ea580c] shrink-0" />
              <span>{siteSettings.payments.disabledMessage.trim()}</span>
            </div>
          )}

          {banner && banner.text.trim() && (
            <div
              className={`max-w-3xl mx-auto mt-4 rounded-xl border px-4 py-3 text-xs sm:text-sm flex items-center gap-2.5 ${
                banner.type === "ok"
                  ? "bg-[#ecfdf3] border-[#bbf7d0] text-[#166534]"
                  : "bg-[#fff5eb] border-[#fdba74] text-[#9a3412]"
              }`}
            >
              <ShieldCheck className="size-4 shrink-0" />
              <span>{banner.text}</span>
            </div>
          )}
        </section>

        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            <div className="rounded-3xl bg-white border border-[#e2e8f0] p-8 flex flex-col justify-between shadow-[0_6px_24px_rgba(15,23,42,0.03)]">
              <div>
                <span className="font-measure text-[11px] font-bold uppercase tracking-wider text-[#64748b] bg-[#f1f5f9] px-2.5 py-1 rounded-full inline-block">
                  Starter
                </span>
                <div className="mt-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">Starter</h2>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    {PLAN_SPECS.free.tagline}
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-1.5">
                  {!ready ? (
                    <Shimmer className="h-10 w-24" />
                  ) : (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {starterPricing.monthlyDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ {annual ? "year" : "month"}</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#64748b] mt-1">No credit card required</div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>{p.starterDailyChecks} verified checks per day</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Earn +{c.freePerCheck} Green Coins per check, redeem {c.redeemCost} for +1 check</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Document &amp; Photo Lab Studio + DPI Checker &amp; Spine Calculator</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>All 8 printer profiles + Custom mm margins (ad-supported)</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                {ready && isPaidActive ? (
                  <Button
                    size="lg"
                    variant="outline"
                    disabled
                    className="w-full h-12 rounded-full border-[#e2e8f0] bg-[#f8fafc] text-[#64748b] font-bold text-sm"
                  >
                    Included in {usage.planTier === "business" ? "Business" : "Pro"}
                  </Button>
                ) : (
                  <Link
                    href="/studio"
                    className="w-full h-12 rounded-full border border-[#e2e8f0] bg-[#f8fafc] hover:bg-[#f1f5f9] text-[#475569] font-bold text-sm flex items-center justify-center transition-colors"
                  >
                    {ready && usage.userEmail ? "Current Plan · Open Studio" : "Start Free"}
                  </Link>
                )}
              </div>
            </div>

            <div
              className={`group rounded-3xl bg-white border-2 p-8 flex flex-col justify-between shadow-[0_10px_32px_rgba(15,23,42,0.05)] transition-all duration-200 ${
                ready && proDecision.action === "current"
                  ? "border-[#16a34a] ring-1 ring-[#16a34a]/15"
                  : `border-[#e2e8f0] hover:-translate-y-1 ${
                      annual
                        ? "hover:border-[#ea580c] hover:shadow-[0_22px_44px_-14px_rgba(234,88,12,0.24)]"
                        : "hover:border-[#16a34a] hover:shadow-[0_22px_44px_-14px_rgba(22,163,74,0.24)]"
                    }`
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`font-measure text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full inline-block transition-colors ${
                      ready && proDecision.action === "current"
                        ? "bg-[#16a34a] text-white"
                        : annual
                          ? "bg-[#fff5eb] text-[#9a3412]"
                          : "bg-[#ecfdf3] text-[#15803d]"
                    }`}
                  >
                    {ready && proDecision.action === "current" ? "Current Plan" : "Most Popular"}
                  </span>
                  {ready && proDecision.upgradeCredit > 0 && (
                    <span className="font-measure text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d]">
                      −{formatCurrencyAmount(proDecision.upgradeCredit, currency)} plan credit
                    </span>
                  )}
                </div>
                <div className="mt-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">Pro</h2>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    {PLAN_SPECS.pro.tagline}
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-2 flex-wrap">
                  {!ready ? (
                    <Shimmer className="h-10 w-28" />
                  ) : proDecision.upgradeCredit > 0 ? (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#15803d]">
                        {formatCurrencyAmount(proDecision.netUpgradePrice, currency)}
                      </span>
                      <span className="font-measure text-base font-bold text-[#94a3b8] line-through">
                        {formatCurrencyAmount(proDecision.baseAmount, currency)}
                      </span>
                      <span className="text-sm text-[#64748b]">/ {annual ? "year" : "month"}</span>
                    </>
                  ) : annual ? (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {proPricing.yearlyTotalDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ year</span>
                      {proPricing.discountPercent > 0 && (
                        <span className="font-measure text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
                          Save {proPricing.discountPercent}%
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {proPricing.monthlyDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ month</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#64748b] mt-1.5 font-measure">
                  {!ready ? (
                    <Shimmer className="h-3.5 w-44" />
                  ) : proDecision.action === "current" ? (
                    `Active${activeExpText ? ` until ${activeExpText}` : ""} · Switch to Yearly or Business`
                  ) : proDecision.upgradeCredit > 0 ? (
                    `${proDecision.creditLabel} applied automatically · No autopay`
                  ) : annual ? (
                    `${proPricing.yearlyPerMonthDisplay} / month · One-time payment · No autopay`
                  ) : (
                    `One-time monthly payment in ${currency} · No autopay`
                  )}
                </div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>{p.proMonthlyChecks.toLocaleString()} checks per month across Studio &amp; all tools</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>Zero advertisements anywhere on the platform</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>Earn +{c.paidPerCheck} Green Coins per check, redeem {c.redeemCost} for +1 check</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>All commercial Prepress tools unlocked</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <Button
                  size="lg"
                  variant="outline"
                  disabled={!ready || !dodoEnabled || !proDecision.allowed || hasPendingOrder}
                  onClick={() => handleCheckout("pro")}
                  className={`w-full h-12 rounded-full font-bold gap-2 transition-colors duration-200 ${
                    ready && proDecision.action === "current"
                      ? "border-[#bbf7d0] bg-[#ecfdf3] text-[#15803d] opacity-100 cursor-default"
                      : !proDecision.allowed || hasPendingOrder
                        ? "border-[#e2e8f0] bg-[#f8fafc] text-[#64748b] cursor-not-allowed"
                        : `border-[#cbd5e1] bg-white text-[#1d352a] pressable ${
                            annual
                              ? "group-hover:bg-[#ea580c] group-hover:text-white group-hover:border-[#ea580c] hover:bg-[#f97316] hover:text-white hover:border-[#f97316]"
                              : "group-hover:bg-[#16a34a] group-hover:text-white group-hover:border-[#16a34a] hover:bg-[#15803d] hover:text-white hover:border-[#15803d]"
                          }`
                  }`}
                >
                  {ready && proDecision.action === "current" ? (
                    <CheckCircle2 className="size-4" />
                  ) : hasPendingOrder && proDecision.allowed ? (
                    <Clock className="size-4" />
                  ) : (
                    <Rocket className="size-4" />
                  )}
                  <span>
                    {hasPendingOrder && proDecision.allowed
                      ? "Payment Pending"
                      : !dodoEnabled && proDecision.allowed
                        ? "Checkout Paused"
                        : proDecision.buttonLabel}
                  </span>
                </Button>
              </div>
            </div>

            <div
              className={`group rounded-3xl bg-white border-2 p-8 flex flex-col justify-between shadow-[0_10px_32px_rgba(15,23,42,0.05)] transition-all duration-200 ${
                ready && bizDecision.action === "current"
                  ? "border-[#16a34a] ring-1 ring-[#16a34a]/15"
                  : `border-[#e2e8f0] hover:-translate-y-1 ${
                      annual
                        ? "hover:border-[#ea580c] hover:shadow-[0_22px_44px_-14px_rgba(234,88,12,0.24)]"
                        : "hover:border-[#16a34a] hover:shadow-[0_22px_44px_-14px_rgba(22,163,74,0.24)]"
                    }`
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`font-measure text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full inline-block ${
                      ready && bizDecision.action === "current"
                        ? "bg-[#16a34a] text-white"
                        : "text-[#64748b] bg-[#f1f5f9]"
                    }`}
                  >
                    {ready && bizDecision.action === "current" ? "Current Plan" : "Business"}
                  </span>
                  {ready && bizDecision.upgradeCredit > 0 && (
                    <span className="font-measure text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d]">
                      −{formatCurrencyAmount(bizDecision.upgradeCredit, currency)} plan credit
                    </span>
                  )}
                </div>
                <div className="mt-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">Business</h2>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    {PLAN_SPECS.business.tagline}
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-2 flex-wrap">
                  {!ready ? (
                    <Shimmer className="h-10 w-28" />
                  ) : bizDecision.upgradeCredit > 0 ? (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#15803d]">
                        {formatCurrencyAmount(bizDecision.netUpgradePrice, currency)}
                      </span>
                      <span className="font-measure text-base font-bold text-[#94a3b8] line-through">
                        {formatCurrencyAmount(bizDecision.baseAmount, currency)}
                      </span>
                      <span className="text-sm text-[#64748b]">/ {annual ? "year" : "month"}</span>
                    </>
                  ) : annual ? (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {bizPricing.yearlyTotalDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ year</span>
                      {bizPricing.discountPercent > 0 && (
                        <span className="font-measure text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
                          Save {bizPricing.discountPercent}%
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {bizPricing.monthlyDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ month</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#64748b] mt-1.5 font-measure">
                  {!ready ? (
                    <Shimmer className="h-3.5 w-44" />
                  ) : bizDecision.action === "current" ? (
                    `Active${activeExpText ? ` until ${activeExpText}` : ""}${
                      usage.billingCycle === "monthly" ? " · Switch to Yearly anytime" : " · Highest tier active"
                    }`
                  ) : bizDecision.upgradeCredit > 0 ? (
                    `${bizDecision.creditLabel} applied automatically · No autopay`
                  ) : annual ? (
                    `${bizPricing.yearlyPerMonthDisplay} / month · One-time payment · No autopay`
                  ) : (
                    `One-time monthly payment in ${currency} · No autopay`
                  )}
                </div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>{p.businessMonthlyChecks.toLocaleString()} checks per month across Studio &amp; all tools</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>Zero advertisements anywhere on the platform</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>Earn +{c.paidPerCheck} Green Coins per check, redeem {c.redeemCost} for +1 check</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>All commercial tools including Packaging &amp; Barcodes</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                {ready && bizDecision.action === "downgrade_blocked" && !annual ? (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => setAnnual(true)}
                    className="w-full h-12 rounded-full border-[#fdba74] bg-[#fff5eb] hover:bg-[#ffedd5] text-[#9a3412] font-bold gap-2 cursor-pointer"
                  >
                    <Rocket className="size-4" />
                    <span>Switch to Yearly to Upgrade</span>
                  </Button>
                ) : (
                  <Button
                    size="lg"
                    variant="outline"
                    disabled={!ready || !dodoEnabled || !bizDecision.allowed || hasPendingOrder}
                    onClick={() => handleCheckout("business")}
                    className={`w-full h-12 rounded-full font-bold gap-2 transition-colors duration-200 ${
                      ready && bizDecision.action === "current"
                        ? "border-[#bbf7d0] bg-[#ecfdf3] text-[#15803d] opacity-100 cursor-default"
                        : !bizDecision.allowed || hasPendingOrder
                          ? "border-[#e2e8f0] bg-[#f8fafc] text-[#64748b] cursor-not-allowed"
                          : `border-[#cbd5e1] bg-white text-[#1d352a] pressable ${
                              annual
                                ? "group-hover:bg-[#ea580c] group-hover:text-white group-hover:border-[#ea580c] hover:bg-[#f97316] hover:text-white hover:border-[#f97316]"
                                : "group-hover:bg-[#16a34a] group-hover:text-white group-hover:border-[#16a34a] hover:bg-[#15803d] hover:text-white hover:border-[#15803d]"
                            }`
                    }`}
                  >
                    {ready && bizDecision.action === "current" ? (
                      <CheckCircle2 className="size-4" />
                    ) : hasPendingOrder && bizDecision.allowed ? (
                      <Clock className="size-4" />
                    ) : (
                      <Rocket className="size-4" />
                    )}
                    <span>
                      {hasPendingOrder && bizDecision.allowed
                        ? "Payment Pending"
                        : !dodoEnabled && bizDecision.allowed
                          ? "Checkout Paused"
                          : bizDecision.buttonLabel}
                    </span>
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-10 rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#52685d]">
            <div className="flex items-center gap-2">
              <Lock className="size-4 text-[#16a34a]" />
              <span>Every tier executes PDF, Word, and Photo processing strictly inside your browser.</span>
            </div>
            <Link href="/coins" className="font-bold text-[#ea580c] hover:underline">
              Explore Green Coins Ledger →
            </Link>
          </div>
        </section>

        <section className="max-w-[1100px] mx-auto px-5 sm:px-8 pb-24">
          <div className="rounded-3xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs">
            <div className="px-6 py-5 border-b border-[#edf3eb]">
              <h2 className="font-display text-xl font-extrabold text-[#1d352a]">
                Full Plan Comparison
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#edf3eb] bg-[#fafcf8] text-[#52685d]">
                    <th className="py-3.5 px-6 font-bold">Capability</th>
                    <th className="py-3.5 px-4 text-center font-bold">Starter</th>
                    <th
                      className={`py-3.5 px-4 text-center font-bold transition-colors ${
                        annual ? "text-[#ea580c]" : "text-[#15803d]"
                      }`}
                    >
                      Pro
                    </th>
                    <th
                      className={`py-3.5 px-6 text-center font-bold transition-colors ${
                        annual ? "text-[#ea580c]" : "text-[#15803d]"
                      }`}
                    >
                      Business
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f6ef]">
                  {comparisonRows.map((row) => (
                    <tr key={row.feature} className="hover:bg-[#fafcf8]">
                      <td className="py-3.5 px-6 font-semibold text-[#1d352a]">{row.feature}</td>
                      {[row.free, row.pro, row.business].map((val, idx) => (
                        <td key={idx} className="py-3.5 px-4 text-center">
                          {val === true ? (
                            <Check className="size-4 text-[#16a34a] mx-auto" />
                          ) : val === false ? (
                            <Minus className="size-4 text-[#cbd5e1] mx-auto" />
                          ) : (
                            <span className="font-measure font-bold text-[#1d352a]">{val}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <PricingCheckoutModal
        open={Boolean(checkoutPlan)}
        plan={checkoutPlan || "pro"}
        billing={annual ? "yearly" : "monthly"}
        currency={currency}
        onClose={() => setCheckoutPlan(null)}
        onInstantActivated={(orderRef) => {
          setCheckoutPlan(null);
          setStatusCancelled(false);
          setStatusOrderRef(orderRef);
        }}
      />

      <CheckoutStatusModal
        orderRef={statusOrderRef}
        wasCancelled={statusCancelled}
        onClose={() => {
          setStatusOrderRef(null);
          setStatusCancelled(false);
          void refreshServerUsage();
          if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            url.searchParams.delete("checkout");
            url.searchParams.delete("order");
            window.history.replaceState({}, "", url.toString());
          }
        }}
      />

      <SiteFooter />
    </div>
  );
}
