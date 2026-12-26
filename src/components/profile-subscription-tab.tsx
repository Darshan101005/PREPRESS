"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  ExternalLink,
  Receipt,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import {
  buildPaymentDetailRows,
  formatCurrencyAmount,
  formatPaymentMethodLabel,
  getOrderStatusMeta,
  PaymentOrderSummary,
} from "@/lib/payment-format";
import { PLAN_SPECS, PlanTier } from "@/lib/plans";

interface SubscriptionSnapshot {
  planTier: PlanTier;
  billingCycle: "monthly" | "yearly";
  planStartedAt: string | null;
  planExpiresAt: string | null;
  period: "day" | "month";
  limit: number;
  used: number;
  bonusRuns: number;
  remaining: number;
  greenCoins: number;
  coinsPerCheck: number;
  adsEnabled: boolean;
  timezone: string;
  pricingCurrency: "INR" | "USD";
}

function fmtDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

function fmtDateTime(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

export function ProfileSubscriptionTab({ onPlanRefreshed }: { onPlanRefreshed?: () => void }) {
  const [sub, setSub] = useState<SubscriptionSnapshot | null>(null);
  const [orders, setOrders] = useState<PaymentOrderSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const onPlanRefreshedRef = useRef(onPlanRefreshed);

  useEffect(() => {
    onPlanRefreshedRef.current = onPlanRefreshed;
  }, [onPlanRefreshed]);

  const loadData = useCallback(async (opts?: { silent?: boolean; notifyParent?: boolean }) => {
    const isInitial = !hasLoadedRef.current && !opts?.silent;
    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    try {
      const res = await fetch("/api/payments/my", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSub(data.subscription || null);
        setOrders(data.orders || []);
        hasLoadedRef.current = true;
        if (opts?.notifyParent) {
          onPlanRefreshedRef.current?.();
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData({ notifyParent: false });
  }, [loadData]);

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4">
          <Shimmer className="h-5 w-44" />
          <Shimmer className="h-8 w-56" />
          <Shimmer className="h-3 w-full rounded-full" />
        </div>
        <div className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-3">
          <Shimmer className="h-5 w-48" />
          <Shimmer className="h-16 w-full rounded-xl" />
          <Shimmer className="h-16 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const tier: PlanTier = sub?.planTier || "free";
  const isPaid = tier === "pro" || tier === "business";
  const planName = PLAN_SPECS[tier]?.name || "Starter";
  const used = sub?.used ?? 0;
  const limit = sub?.limit ?? 3;
  const remaining = sub?.remaining ?? 0;
  const pctUsed = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-5 shadow-2xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 flex-wrap">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                  isPaid
                    ? "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                    : "bg-[#f1f5f9] text-[#475569] border border-[#e2e8f0]"
                }`}
              >
                {isPaid ? "Active Paid Plan" : "Free Tier"}
              </span>
              {isPaid && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]">
                  {sub?.billingCycle === "yearly" ? "Yearly Term" : "Monthly Term"} · No Autopay
                </span>
              )}
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#1d352a] mt-2">
              {planName} Plan
            </h2>
            <p className="text-xs text-[#52685d] mt-0.5">
              {isPaid
                ? `Ad-free commercial workspace with ${limit.toLocaleString()} monthly checks and +${sub?.coinsPerCheck ?? 5} Green Coins per check. Daily 3-check cap does not apply.`
                : `Free Starter workspace with ${limit} verified checks every 24 hours (resets automatically at 12:00 AM ${sub?.timezone || "local time"}).`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={refreshing}
              onClick={() => void loadData({ silent: true, notifyParent: true })}
              className="h-9 rounded-full border-[#cde0ca] bg-white font-bold gap-1.5 text-xs"
            >
              <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing..." : "Refresh"}
            </Button>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold"
            >
              <Rocket className="size-3.5" />
              {tier === "business" && sub?.billingCycle === "yearly" ? "View Plans" : "Upgrade Plan"}
            </Link>
          </div>
        </div>

        <div className="rounded-2xl bg-[#f7faf5] border border-[#dce7d8] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#1d352a] inline-flex items-center gap-1.5">
              <Zap className="size-3.5 text-[#ea580c]" />
              {isPaid ? "Monthly Check Allowance" : "Daily Check Allowance"}
            </span>
            <span className="font-measure font-extrabold text-[#15803d]">
              {remaining.toLocaleString()} remaining{" "}
              <span className="font-normal text-[#52685d]">
                ({used.toLocaleString()} used of {limit.toLocaleString()}
                {sub && sub.bonusRuns > 0 ? ` + ${sub.bonusRuns} bonus` : ""})
              </span>
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#e2ece0] overflow-hidden">
            <div
              style={{ width: `${pctUsed}%` }}
              className={`h-full rounded-full transition-all ${
                pctUsed >= 90 ? "bg-[#ea580c]" : "bg-[#16a34a]"
              }`}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 text-xs">
            <div className="rounded-xl bg-white border border-[#edf3eb] p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Plan Status
              </div>
              <div className="font-bold text-[#1d352a] mt-0.5 inline-flex items-center gap-1">
                {isPaid ? (
                  <>
                    <CheckCircle2 className="size-3.5 text-[#16a34a]" />
                    <span>All 8 Tools Unlocked</span>
                  </>
                ) : (
                  <span>Starter Tools Active</span>
                )}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#edf3eb] p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] inline-flex items-center gap-1">
                <Calendar className="size-3" />
                {isPaid ? "Valid Until" : "Reset Schedule"}
              </div>
              <div className="font-bold text-[#1d352a] mt-0.5">
                {isPaid
                  ? fmtDate(sub?.planExpiresAt)
                  : "12:00 AM Local Time"}
              </div>
            </div>
            <div className="rounded-xl bg-white border border-[#edf3eb] p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] inline-flex items-center gap-1">
                <Coins className="size-3 text-[#16a34a]" />
                Green Coins Wallet
              </div>
              <div className="font-measure font-extrabold text-[#15803d] mt-0.5">
                {sub?.greenCoins ?? 0} coins{" "}
                <span className="font-normal text-[11px] text-[#52685d]">
                  (+{sub?.coinsPerCheck ?? 3}/check)
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4 shadow-2xs">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-extrabold text-[#1d352a] inline-flex items-center gap-2">
              <Receipt className="size-4 text-[#ea580c]" />
              <span>Billing &amp; Receipt History</span>
            </h3>
            <p className="text-xs text-[#52685d] mt-0.5">
              Download official PDF invoices and view payment method details for your upgrades.
            </p>
          </div>
        </div>

        {orders.length === 0 ? (
          <div className="rounded-2xl bg-[#f7faf5] border border-[#dce7d8] p-8 text-center space-y-2">
            <CreditCard className="size-7 text-[#94a3b8] mx-auto" />
            <div className="text-sm font-bold text-[#1d352a]">No transactions yet</div>
            <p className="text-xs text-[#52685d] max-w-sm mx-auto">
              You are currently on the free Starter tier. Upgrade anytime with one-time Monthly or Yearly plans — zero autopay.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const meta = getOrderStatusMeta(order.status);
              const isPaidOrder = order.status === "succeeded" || order.status === "refunded";
              const isOpen = expandedOrder === order.order_ref;
              const rows = buildPaymentDetailRows(order, "customer");

              return (
                <div
                  key={order.id}
                  className="rounded-2xl border border-[#dce7d8] bg-[#fafcf8] overflow-hidden"
                >
                  <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display text-sm font-extrabold text-[#1d352a] capitalize">
                          Prepress {order.plan_tier} ({order.billing_cycle})
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                        {order.gateway_env === "test_mode" && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#eff6ff] text-[#1d4ed8]">
                            Test
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#52685d] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-measure font-semibold">{order.order_ref}</span>
                        <span>·</span>
                        <span>{formatPaymentMethodLabel(order)}</span>
                        <span>·</span>
                        <span>{fmtDateTime(order.paid_at || order.created_at)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="text-right">
                        <div className="font-measure text-sm font-extrabold text-[#1d352a]">
                          {formatCurrencyAmount(order.final_amount, order.currency)}
                        </div>
                        {((order.upgrade_credit ?? 0) + order.promo_discount + order.coins_discount) > 0 && (
                          <div className="text-[10px] font-bold text-[#15803d]">
                            Saved {formatCurrencyAmount((order.upgrade_credit ?? 0) + order.promo_discount + order.coins_discount, order.currency)}
                          </div>
                        )}
                      </div>

                      {isPaidOrder && (
                        <a
                          href={`/api/payments/${encodeURIComponent(order.order_ref)}/invoice`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-full bg-white border border-[#cde0ca] hover:border-[#16a34a] text-[11px] font-bold text-[#1d352a]"
                        >
                          <Download className="size-3 text-[#16a34a]" />
                          Receipt
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => setExpandedOrder(isOpen ? null : order.order_ref)}
                        className="h-8 px-3 rounded-full bg-white border border-[#dce7d8] hover:border-[#ea580c] text-[11px] font-bold text-[#52685d] hover:text-[#ea580c] cursor-pointer"
                      >
                        {isOpen ? "Hide" : "Details"}
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="px-4 pb-4 pt-3 border-t border-[#edf3eb] bg-white grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      {rows.map((r) => (
                        <div
                          key={r.label}
                          className="rounded-xl bg-[#f7faf5] border border-[#edf3eb] p-2.5"
                        >
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                            {r.label}
                          </div>
                          {r.href ? (
                            <a
                              href={r.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-bold text-[#ea580c] hover:underline mt-0.5"
                            >
                              <span>{r.value}</span>
                              <ExternalLink className="size-3" />
                            </a>
                          ) : (
                            <div
                              className={`mt-0.5 text-[#1d352a] break-all ${
                                r.mono ? "font-measure font-bold text-[11px]" : "font-semibold"
                              }`}
                            >
                              {r.value}
                            </div>
                          )}
                        </div>
                      ))}
                      {order.plan_expires_at && (
                        <div className="rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] p-2.5 sm:col-span-2 flex items-center gap-2 text-[#15803d]">
                          <ShieldCheck className="size-4 shrink-0" />
                          <span className="font-semibold">
                            Active term valid until <strong>{fmtDate(order.plan_expires_at)}</strong> (no automatic renewal).
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
