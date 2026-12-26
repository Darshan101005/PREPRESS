"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coins,
  Download,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Tag,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePrepress } from "@/context/prepress-context";
import {
  formatCurrencyAmount,
  formatPaymentMethodLabel,
  getOrderStatusMeta,
  PaymentOrderSummary,
} from "@/lib/payment-format";

interface QuoteData {
  ok: boolean;
  blocked?: boolean;
  pendingOrder?: {
    orderRef: string;
    planTier: "pro" | "business";
    billingCycle: "monthly" | "yearly";
    finalAmount: number;
    currency: "INR" | "USD";
    status: "pending" | "processing";
    expiresAt: string | null;
  } | null;
  error?: string;
  planTier: "pro" | "business";
  billingCycle: "monthly" | "yearly";
  currency: "INR" | "USD";
  baseAmount: number;
  upgradeCredit?: number;
  upgradeCreditLabel?: string | null;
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

interface PricingCheckoutModalProps {
  open: boolean;
  plan: "pro" | "business";
  billing: "monthly" | "yearly";
  currency: "INR" | "USD";
  onClose: () => void;
  onInstantActivated: (orderRef: string) => void;
}

export function PricingCheckoutModal({
  open,
  plan,
  billing,
  currency,
  onClose,
  onInstantActivated,
}: PricingCheckoutModalProps) {
  const { usage, siteSettings, refreshServerUsage } = usePrepress();
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [useGreenCoins, setUseGreenCoins] = useState(false);
  const [requestedCoins, setRequestedCoins] = useState<number | null>(null);
  const [quote, setQuote] = useState<QuoteData | null>(null);
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);
  const [loadingQuote, setLoadingQuote] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [redirectUrl, setRedirectUrl] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const quoteReqIdRef = useRef(0);

  const fetchQuote = useCallback(
    async (opts?: { promo?: string; useCoins?: boolean; reqCoins?: number | null }) => {
      const reqId = ++quoteReqIdRef.current;
      setLoadingQuote(true);
      setPromoError(null);
      try {
        const promoVal = opts?.promo !== undefined ? opts.promo : appliedPromo;
        const coinsToggle = opts?.useCoins !== undefined ? opts.useCoins : useGreenCoins;
        const coinsNum = opts?.reqCoins !== undefined ? opts.reqCoins : requestedCoins;

        const res = await fetch("/api/promo/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            plan,
            billing,
            promoCode: promoVal,
            useGreenCoins: coinsToggle,
            ...(coinsNum != null ? { requestedCoins: coinsNum } : {}),
          }),
        });
        if (reqId !== quoteReqIdRef.current) return;
        const data = (await res.json()) as QuoteData;
        if (!res.ok || !data.ok) {
          if (data.blocked || res.status === 409) {
            setBlockedMsg(data.error || "This plan change is not available while your current plan is active.");
            setQuote(null);
            return;
          }
          setPromoError(data.error || "Invalid promo code.");
          if (promoVal) {
            setAppliedPromo("");
          }
          const fallbackRes = await fetch("/api/promo/validate", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              plan,
              billing,
              promoCode: "",
              useGreenCoins: coinsToggle,
              ...(coinsNum != null ? { requestedCoins: coinsNum } : {}),
            }),
          });
          if (reqId !== quoteReqIdRef.current) return;
          if (fallbackRes.ok) {
            setQuote((await fallbackRes.json()) as QuoteData);
          }
          return;
        }
        setQuote(data);
        if (promoVal) setAppliedPromo(data.promoCode || "");
      } catch {
        if (reqId === quoteReqIdRef.current) {
          setPromoError("Could not calculate checkout pricing. Please try again.");
        }
      } finally {
        if (reqId === quoteReqIdRef.current) {
          setLoadingQuote(false);
        }
      }
    },
    [appliedPromo, billing, plan, requestedCoins, useGreenCoins]
  );

  const isSignedIn = Boolean(usage.userEmail);

  useEffect(() => {
    if (!open) return;
    setPromoInput("");
    setAppliedPromo("");
    setPromoError(null);
    setBlockedMsg(null);
    setUseGreenCoins(false);
    setRequestedCoins(null);
    setSubmitError(null);
    setRedirectUrl(null);
    setSubmitting(false);
    if (isSignedIn) {
      void fetchQuote({ promo: "", useCoins: false, reqCoins: null });
    } else {
      setQuote(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, plan, billing, currency, isSignedIn]);

  useEffect(() => {
    const onPageShow = () => {
      setSubmitting(false);
      setRedirectUrl(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onCloseRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, submitting]);

  if (!open) return null;

  const planTitle = plan === "business" ? "Business" : "Pro";
  const checksText =
    plan === "business"
      ? `${siteSettings.pricing.businessMonthlyChecks.toLocaleString()} checks / month`
      : `${siteSettings.pricing.proMonthlyChecks.toLocaleString()} checks / month`;
  const termText = billing === "yearly" ? "12 Months (365 days · No Autopay)" : "1 Month (30 days · No Autopay)";
  const maxCoinsCap = billing === "yearly" ? siteSettings.coins.maxCheckoutCoinsYearly : siteSettings.coins.maxCheckoutCoinsMonthly;
  const coinValueText = currency === "INR" ? `₹${siteSettings.coins.coinValueInr}` : `$${siteSettings.coins.coinValueUsd.toFixed(2)}`;

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = promoInput.trim().toUpperCase();
    if (!cleaned) return;
    void fetchQuote({ promo: cleaned });
  };

  const handleRemovePromo = () => {
    setPromoInput("");
    setAppliedPromo("");
    setPromoError(null);
    void fetchQuote({ promo: "" });
  };

  const handleToggleCoins = (checked: boolean) => {
    setUseGreenCoins(checked);
    setRequestedCoins(null);
    void fetchQuote({ useCoins: checked, reqCoins: null });
  };

  const handleStepCoins = (nextVal: number) => {
    const cap = quote?.maxCoinsApplicable ?? 0;
    const clamped = Math.max(0, Math.min(cap, Math.floor(nextVal)));
    setRequestedCoins(clamped);
    if (clamped === 0) {
      setUseGreenCoins(false);
      void fetchQuote({ useCoins: false, reqCoins: 0 });
    } else {
      setUseGreenCoins(true);
      void fetchQuote({ useCoins: true, reqCoins: clamped });
    }
  };

  const handleProceed = async () => {
    setSubmitting(true);
    setSubmitError(null);
    let redirecting = false;
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          billing,
          promoCode: appliedPromo || undefined,
          useGreenCoins,
          ...(useGreenCoins && requestedCoins != null ? { requestedCoins } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Could not start checkout.");
        return;
      }
      if (data.instantActivated && data.orderRef) {
        await refreshServerUsage();
        onInstantActivated(data.orderRef);
        return;
      }
      if (data.checkoutUrl) {
        redirecting = true;
        setRedirectUrl(String(data.checkoutUrl));
        window.location.assign(String(data.checkoutUrl));
        return;
      }
      setSubmitError("Checkout URL was not returned. Please try again.");
    } catch {
      setSubmitError("Unable to reach checkout server right now.");
    } finally {
      if (!redirecting) setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f1f18]/50 backdrop-blur-[2px]"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-white border border-[#dce7d8] shadow-2xl overflow-hidden text-[#1d352a]"
      >
        <div className="px-6 py-5 border-b border-[#edf3eb] bg-[#fafcf8] flex items-start justify-between gap-3">
          <div>
            <div className="font-measure text-[10px] font-bold uppercase tracking-wider text-[#15803d]">
              One-Time Term Upgrade · No Autopay
            </div>
            <h2 id="checkout-modal-title" className="font-display text-xl font-extrabold mt-0.5">
              Prepress {planTitle} — {billing === "yearly" ? "Yearly" : "Monthly"}
            </h2>
            <p className="text-xs text-[#52685d] mt-0.5">
              {checksText} · {termText}
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close checkout"
            className="size-8 rounded-xl border border-[#dce7d8] bg-white hover:border-[#ea580c] text-[#52685d] flex items-center justify-center cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {!isSignedIn ? (
            <div className="rounded-2xl bg-[#fff5eb] border border-[#fdba74] p-5 text-center space-y-3">
              <div className="size-11 rounded-2xl bg-white border border-[#fdba74] text-[#ea580c] flex items-center justify-center mx-auto">
                <Lock className="size-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-extrabold text-[#1d352a]">
                  Sign in to upgrade your account
                </h3>
                <p className="text-xs text-[#52685d] mt-1">
                  Your {planTitle} plan, monthly check allowance, Green Coins discount, and PDF invoices are linked directly to your Prepress account.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <Link
                  href={`/auth?mode=login&next=${encodeURIComponent(`/pricing?upgrade=${plan}&billing=${billing}`)}`}
                  className="inline-flex items-center justify-center h-10 px-5 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold gap-1.5"
                >
                  <span>Log in to Continue</span>
                  <ArrowRight className="size-3.5" />
                </Link>
                <Link
                  href={`/auth?mode=signup&next=${encodeURIComponent(`/pricing?upgrade=${plan}&billing=${billing}`)}`}
                  className="inline-flex items-center justify-center h-10 px-5 rounded-full border border-[#cde0ca] bg-white hover:bg-[#f7faf5] text-[#1d352a] text-xs font-bold"
                >
                  Create Account
                </Link>
              </div>
            </div>
          ) : blockedMsg ? (
            <div className="rounded-2xl bg-[#fff5eb] border border-[#fdba74] p-5 text-center space-y-3">
              <AlertTriangle className="size-8 text-[#ea580c] mx-auto" />
              <div className="font-display text-base font-extrabold text-[#1d352a]">
                Plan Already Active
              </div>
              <p className="text-xs text-[#52685d] leading-relaxed">{blockedMsg}</p>
              <Button onClick={onClose} className="rounded-full bg-[#ea580c] text-white font-bold px-6 text-xs">
                Close
              </Button>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#3d5448] flex items-center gap-1.5">
                  <Tag className="size-3.5 text-[#ea580c]" />
                  <span>Promo Code</span>
                </label>

                {appliedPromo ? (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <span className="font-measure font-extrabold text-[#15803d]">{appliedPromo}</span>
                      {quote?.promoDescription && (
                        <span className="text-[#3d5448] ml-2">{quote.promoDescription}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleRemovePromo}
                      className="text-[#15803d] hover:text-[#dc2626] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <X className="size-3.5" />
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="flex gap-2">
                    <input
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="Enter promo code"
                      className="flex-1 h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3.5 font-measure text-xs font-bold uppercase tracking-wider text-[#1d352a] outline-none focus:border-[#ea580c]"
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={loadingQuote || !promoInput.trim()}
                      className="h-10 rounded-xl border-[#cde0ca] bg-white hover:border-[#ea580c] font-bold px-4 text-xs"
                    >
                      Apply
                    </Button>
                  </form>
                )}

                {promoError && (
                  <p className="text-[11px] font-semibold text-[#dc2626] flex items-center gap-1">
                    <AlertTriangle className="size-3 shrink-0" />
                    {promoError}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[#dce7d8] bg-[#f7faf5] p-4 space-y-3">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useGreenCoins}
                    disabled={!quote || quote.maxCoinsApplicable <= 0 || loadingQuote}
                    onChange={(e) => handleToggleCoins(e.target.checked)}
                    className="mt-0.5 size-4 accent-[#16a34a] rounded cursor-pointer disabled:cursor-not-allowed"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs font-extrabold text-[#1d352a] inline-flex items-center gap-1.5">
                        <Coins className="size-3.5 text-[#16a34a]" />
                        Use Green Coins for instant discount
                      </span>
                      <span className="font-measure text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-[#cde0ca] text-[#15803d]">
                        Balance: {quote?.userGreenCoins ?? usage.greenCoins} coins
                      </span>
                    </div>
                    <p className="text-[11px] text-[#52685d] mt-1">
                      1 Green Coin = {coinValueText} · Up to <strong>{maxCoinsCap} coins</strong> allowed on{" "}
                      {billing === "yearly" ? "yearly" : "monthly"} plans.
                      {quote && quote.maxCoinsApplicable === 0 && " Earn coins from checks to unlock coin discounts."}
                    </p>
                  </div>
                </label>

                {useGreenCoins && quote && quote.maxCoinsApplicable > 0 && (
                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#e2ece0] text-xs">
                    <span className="font-semibold text-[#3d5448]">Coins to apply</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleStepCoins((quote.coinsApplied || 1) - 1)}
                        className="size-7 rounded-lg bg-white border border-[#cde0ca] font-bold hover:border-[#ea580c] cursor-pointer"
                      >
                        −
                      </button>
                      <span className="font-measure font-extrabold w-10 text-center text-[#1d352a]">
                        {quote.coinsApplied}
                      </span>
                      <button
                        type="button"
                        disabled={quote.coinsApplied >= quote.maxCoinsApplicable}
                        onClick={() => handleStepCoins((quote.coinsApplied || 0) + 1)}
                        className="size-7 rounded-lg bg-white border border-[#cde0ca] font-bold hover:border-[#ea580c] disabled:opacity-40 cursor-pointer"
                      >
                        +
                      </button>
                      <span className="font-measure text-[11px] font-bold text-[#15803d] ml-1">
                        (−{formatCurrencyAmount(quote.coinsDiscount, currency)})
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#dce7d8] bg-white p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between text-[#52685d]">
                  <span>
                    Prepress {planTitle} ({billing === "yearly" ? "Yearly" : "Monthly"})
                  </span>
                  <span className="font-measure font-bold text-[#1d352a]">
                    {quote ? formatCurrencyAmount(quote.baseAmount, currency) : "—"}
                  </span>
                </div>

                {quote && (quote.upgradeCredit ?? 0) > 0 && (
                  <div className="flex items-center justify-between text-[#15803d]">
                    <span>{quote.upgradeCreditLabel || "Active Plan Credit"}</span>
                    <span className="font-measure font-bold">
                      −{formatCurrencyAmount(quote.upgradeCredit, currency)}
                    </span>
                  </div>
                )}

                {quote && quote.promoDiscount > 0 && (
                  <div className="flex items-center justify-between text-[#15803d]">
                    <span>Promo ({quote.promoCode})</span>
                    <span className="font-measure font-bold">
                      −{formatCurrencyAmount(quote.promoDiscount, currency)}
                    </span>
                  </div>
                )}

                {quote && quote.coinsDiscount > 0 && (
                  <div className="flex items-center justify-between text-[#15803d]">
                    <span>Green Coins ({quote.coinsApplied} coins)</span>
                    <span className="font-measure font-bold">
                      −{formatCurrencyAmount(quote.coinsDiscount, currency)}
                    </span>
                  </div>
                )}

                <div className="pt-2.5 mt-1 border-t border-[#edf3eb] flex items-center justify-between">
                  <span className="font-display text-sm font-extrabold text-[#1d352a]">
                    Total Payable
                  </span>
                  <span className="font-display text-xl font-extrabold text-[#15803d]">
                    {loadingQuote || !quote
                      ? "..."
                      : formatCurrencyAmount(quote.finalAmount, currency)}
                  </span>
                </div>
              </div>

              {submitError && (
                <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs font-semibold text-[#991b1b] flex items-start gap-2">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                  <span>{submitError}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <Button
                  type="button"
                  disabled={submitting || loadingQuote || !quote}
                  onClick={() => void handleProceed()}
                  className="w-full h-12 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-sm gap-2 shadow-sm"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>{redirectUrl ? "Redirecting to Dodo Payments..." : "Preparing secure checkout..."}</span>
                    </>
                  ) : quote && quote.finalAmount <= 0 ? (
                    <>
                      <ShieldCheck className="size-4" />
                      <span>Activate {planTitle} Plan Now</span>
                    </>
                  ) : (
                    <>
                      <span>
                        Pay {quote ? formatCurrencyAmount(quote.finalAmount, currency) : ""} via Dodo Payments
                      </span>
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
                {redirectUrl && (
                  <a
                    href={redirectUrl}
                    className="block text-center text-xs font-bold text-[#ea580c] hover:underline"
                  >
                    Click here if Dodo Payments checkout does not open automatically →
                  </a>
                )}
                <p className="text-[11px] text-center text-[#64748b]">
                  {siteSettings.payments.dodo.environment === "test_mode"
                    ? "Sandbox Test Mode active · One-time payment, no autopay."
                    : "Secured by Dodo Payments · UPI, Cards & NetBanking · One-time payment, no autopay."}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

interface CheckoutStatusModalProps {
  orderRef: string | null;
  wasCancelled?: boolean;
  onClose: () => void;
}

export function CheckoutStatusModal({
  orderRef,
  wasCancelled = false,
  onClose,
}: CheckoutStatusModalProps) {
  const { refreshServerUsage } = usePrepress();
  const [order, setOrder] = useState<(PaymentOrderSummary & { customerMessage?: string | null }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [pollingTimedOut, setPollingTimedOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const attemptsRef = useRef(0);
  const refreshedPlanRef = useRef(false);

  const pollOnce = useCallback(
    async (markCancel = false) => {
      if (!orderRef) return;
      try {
        const qs = new URLSearchParams({ order: orderRef, ...(markCancel ? { cancelled: "1" } : {}) });
        const res = await fetch(`/api/payments/status?${qs.toString()}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Could not verify payment status.");
          setLoading(false);
          return;
        }
        const nextOrder = data.order as PaymentOrderSummary & { customerMessage?: string | null };
        setOrder(nextOrder);
        setLoading(false);
        if (
          (nextOrder.status === "succeeded" ||
            nextOrder.status === "failed" ||
            nextOrder.status === "cancelled" ||
            nextOrder.status === "expired") &&
          !refreshedPlanRef.current
        ) {
          refreshedPlanRef.current = true;
          await refreshServerUsage();
        }
      } catch {
        setErrorMsg("Unable to check payment status right now.");
        setLoading(false);
      }
    },
    [orderRef, refreshServerUsage]
  );

  useEffect(() => {
    if (!orderRef) return;
    attemptsRef.current = 0;
    refreshedPlanRef.current = false;
    setPollingTimedOut(false);
    setLoading(true);
    setErrorMsg(null);
    void pollOnce(wasCancelled);
  }, [orderRef, wasCancelled, pollOnce]);

  useEffect(() => {
    if (!orderRef || !order) return;
    if (order.status !== "pending" && order.status !== "processing") return;
    if (attemptsRef.current >= 60) {
      setPollingTimedOut(true);
      return;
    }
    const timer = setTimeout(() => {
      attemptsRef.current += 1;
      void pollOnce(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, [orderRef, order, pollOnce]);

  if (!orderRef) return null;

  const isSuccess = order?.status === "succeeded";
  const isRefunded = order?.status === "refunded";
  const isPending = !order || order.status === "pending" || order.status === "processing";
  const isFailure =
    order && (order.status === "failed" || order.status === "cancelled" || order.status === "expired");
  const statusMeta = order ? getOrderStatusMeta(order.status) : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f1f18]/50 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md rounded-3xl bg-white border border-[#dce7d8] shadow-2xl overflow-hidden text-[#1d352a]"
      >
        <div className="p-6 text-center space-y-4">
          {loading ? (
            <div className="py-6 space-y-3">
              <Loader2 className="size-10 animate-spin text-[#ea580c] mx-auto" />
              <div className="font-display text-lg font-extrabold">Verifying your payment...</div>
              <p className="text-xs text-[#52685d]">
                Order <code className="font-measure font-bold">{orderRef}</code>
              </p>
            </div>
          ) : errorMsg ? (
            <div className="py-4 space-y-3">
              <AlertTriangle className="size-10 text-[#dc2626] mx-auto" />
              <div className="font-display text-lg font-extrabold">Status Check Error</div>
              <p className="text-xs text-[#52685d]">{errorMsg}</p>
              <Button onClick={onClose} className="rounded-full bg-[#ea580c] text-white font-bold px-6">
                Close
              </Button>
            </div>
          ) : isSuccess && order ? (
            <>
              <div className="size-14 rounded-2xl bg-[#ecfdf3] border border-[#bbf7d0] text-[#16a34a] flex items-center justify-center mx-auto">
                <CheckCircle2 className="size-8" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">
                  {order.plan_tier === "business" ? "Business" : "Pro"} Plan Activated!
                </h2>
                <p className="text-xs text-[#52685d] mt-1">
                  Your {order.billing_cycle === "yearly" ? "yearly" : "monthly"} allowance is active immediately with zero ads and no autopay.
                </p>
              </div>
              <div className="rounded-2xl bg-[#f7faf5] border border-[#dce7d8] p-4 text-left text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#52685d]">Order Ref</span>
                  <span className="font-measure font-bold">{order.order_ref}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52685d]">Amount Paid</span>
                  <span className="font-measure font-extrabold text-[#15803d]">
                    {formatCurrencyAmount(order.final_amount, order.currency)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52685d]">Method</span>
                  <span className="font-semibold">{formatPaymentMethodLabel(order)}</span>
                </div>
                {order.plan_expires_at && (
                  <div className="flex justify-between">
                    <span className="text-[#52685d]">Valid Until</span>
                    <span className="font-semibold">
                      {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
                        new Date(order.plan_expires_at)
                      )}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <a
                  href={`/api/payments/${encodeURIComponent(order.order_ref)}/invoice`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full border border-[#cde0ca] bg-white hover:border-[#16a34a] text-xs font-bold text-[#1d352a]"
                >
                  <Download className="size-3.5" />
                  Download Receipt
                </a>
                <Link
                  href="/studio"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-[#16a34a] hover:bg-[#15803d] text-xs font-bold text-white"
                >
                  Open Studio →
                </Link>
              </div>
            </>
          ) : isPending && order ? (
            <>
              <div className="size-14 rounded-2xl bg-[#fffbeb] border border-[#fde68a] text-[#b45309] flex items-center justify-center mx-auto">
                {pollingTimedOut ? (
                  <Clock className="size-7" />
                ) : (
                  <Loader2 className="size-7 animate-spin" />
                )}
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 mb-2">
                  {statusMeta && (
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${statusMeta.badgeClass}`}>
                      {statusMeta.label}
                    </span>
                  )}
                </div>
                <h2 className="font-display text-xl font-extrabold text-[#1d352a]">
                  {pollingTimedOut ? "Payment Still Confirming" : "Confirming Your Payment"}
                </h2>
                <p className="text-xs text-[#52685d] mt-1 leading-relaxed">
                  {pollingTimedOut
                    ? "Your bank or UPI provider is still settling this transaction. You can safely close this tab — our webhook will activate your plan automatically as soon as confirmation arrives (sessions expire after 30 minutes if unpaid)."
                    : "Waiting for confirmation from Dodo Payments. You can safely stay here or close this tab — your account upgrades automatically once confirmed."}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {order.status === "pending" && order.checkout_url && (
                  <a
                    href={order.checkout_url}
                    className="inline-flex items-center justify-center h-9 px-4 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-xs"
                  >
                    Resume Checkout →
                  </a>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    attemptsRef.current = 0;
                    setPollingTimedOut(false);
                    void pollOnce(false);
                  }}
                  className="rounded-full border-[#cde0ca] font-bold gap-1.5 text-xs"
                >
                  <RefreshCw className="size-3.5" />
                  Check Status Now
                </Button>
                <Button onClick={onClose} className="rounded-full bg-[#1d352a] text-white font-bold text-xs px-5">
                  Close
                </Button>
              </div>
            </>
          ) : isRefunded && order ? (
            <>
              <div className="size-14 rounded-2xl bg-[#f1f5f9] border border-[#cbd5e1] text-[#475569] flex items-center justify-center mx-auto">
                <CheckCircle2 className="size-7" />
              </div>
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#1d352a]">
                  Payment Refunded
                </h2>
                <p className="text-xs text-[#52685d] mt-1 leading-relaxed">
                  Order <code className="font-measure font-bold">{order.order_ref}</code> has been refunded.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                <a
                  href={`/api/payments/${encodeURIComponent(order.order_ref)}/invoice`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full border border-[#cde0ca] bg-white text-xs font-bold text-[#1d352a]"
                >
                  <Download className="size-3.5" />
                  Download Receipt
                </a>
                <Button onClick={onClose} className="rounded-full bg-[#ea580c] text-white font-bold text-xs px-6">
                  Close
                </Button>
              </div>
            </>
          ) : isFailure && order ? (
            <>
              <div className="size-14 rounded-2xl bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] flex items-center justify-center mx-auto">
                <XCircle className="size-8" />
              </div>
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#1d352a]">
                  Payment {statusMeta?.label || "Not Completed"}
                </h2>
                <p className="text-xs text-[#52685d] mt-1 leading-relaxed">
                  {order.customerMessage || "This payment did not complete. No charge was captured."}
                </p>
                {order.coins_used > 0 && order.coins_status === "refunded" && (
                  <p className="text-xs font-bold text-[#15803d] mt-2">
                    Your {order.coins_used} Green Coins have been returned to your wallet.
                  </p>
                )}
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                <Button onClick={onClose} className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-xs px-6">
                  Try Again
                </Button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
