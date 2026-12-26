"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Coins,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  Receipt,
  RefreshCw,
  Search,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { AdminSelect } from "@/components/admin/admin-select";
import {
  buildPaymentDetailRows,
  formatCurrencyAmount,
  formatPaymentMethodLabel,
  getOrderStatusMeta,
  PaymentOrderStatus,
  PaymentOrderSummary,
} from "@/lib/payment-format";

interface SubKpis {
  totalOrders: number;
  paidCount: number;
  pendingCount: number;
  failedCount: number;
  refundedCount: number;
  revenueInr: number;
  revenueUsd: number;
  totalCoinsRedeemed: number;
  activePro: number;
  activeBusiness: number;
}

function fmtLocal(iso?: string | null): string {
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

export function SubscriptionsPanel() {
  const [orders, setOrders] = useState<PaymentOrderSummary[]>([]);
  const [kpis, setKpis] = useState<SubKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const hasLoadedRef = useRef(false);

  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [envFilter, setEnvFilter] = useState("all");

  const [selectedOrder, setSelectedOrder] = useState<PaymentOrderSummary | null>(null);
  const [selectedUser, setSelectedUser] = useState<Record<string, unknown> | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [savingAction, setSavingAction] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadOrders = useCallback(async (silent = false) => {
    if (!hasLoadedRef.current && !silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        plan: planFilter,
        env: envFilter,
        ...(q.trim() ? { q: q.trim() } : {}),
      });
      const res = await fetch(`/api/admin/subscriptions?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
        setKpis(data.kpis || null);
        hasLoadedRef.current = true;
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [envFilter, planFilter, q, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadOrders(hasLoadedRef.current);
    }, hasLoadedRef.current ? 200 : 0);
    return () => clearTimeout(t);
  }, [loadOrders]);

  const openDetail = async (orderRef: string) => {
    setNotice(null);
    const res = await fetch(`/api/admin/subscriptions/${encodeURIComponent(orderRef)}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setSelectedOrder(data.order);
      setSelectedUser(data.user || null);
      setAdminNote(data.order?.admin_note || "");
    }
  };

  const handleSyncDodo = async () => {
    if (!selectedOrder) return;
    setSyncing(true);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/subscriptions/${encodeURIComponent(selectedOrder.order_ref)}`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sync failed.");
      setSelectedOrder(data.order);
      setNotice({ type: "ok", text: `Synced latest status from Dodo (${data.order.status}).` });
      await loadOrders();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Sync failed." });
    } finally {
      setSyncing(false);
    }
  };

  const handleManualAction = async (nextStatus?: PaymentOrderStatus) => {
    if (!selectedOrder) return;
    setSavingAction(true);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/admin/subscriptions/${encodeURIComponent(selectedOrder.order_ref)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            adminNote,
            ...(nextStatus ? { status: nextStatus } : {}),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setSelectedOrder(data.order);
      setNotice({
        type: "ok",
        text: nextStatus
          ? `Order ${selectedOrder.order_ref} updated to ${nextStatus}.`
          : "Admin note saved.",
      });
      await loadOrders();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Update failed." });
    } finally {
      setSavingAction(false);
    }
  };

  if (selectedOrder) {
    const meta = getOrderStatusMeta(selectedOrder.status);
    const detailRows = buildPaymentDetailRows(selectedOrder, "admin");
    const isPaid = selectedOrder.status === "succeeded" || selectedOrder.status === "refunded";
    const canModifyUnpaid =
      selectedOrder.status === "pending" ||
      selectedOrder.status === "processing" ||
      selectedOrder.status === "failed";

    return (
      <div className="space-y-6 w-full">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSelectedOrder(null)}
              className="h-9 rounded-xl bg-white border-[#cde0ca] font-bold gap-1.5"
            >
              <ArrowLeft className="size-3.5" />
              Back to Subscriptions
            </Button>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-xl font-extrabold text-[#1d352a]">
                  {selectedOrder.order_ref}
                </h1>
                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                  {meta.label}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#f1f5f9] text-[#475569]">
                  {selectedOrder.gateway_env === "live_mode" ? "Live Mode" : "Test Mode"}
                </span>
              </div>
              <div className="text-xs text-[#52685d] mt-0.5">
                {selectedOrder.customer_name} ({selectedOrder.user_email}) · {fmtLocal(selectedOrder.created_at)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {selectedOrder.gateway === "dodo" && (
              <Button
                variant="outline"
                size="sm"
                disabled={syncing}
                onClick={() => void handleSyncDodo()}
                className="h-9 rounded-xl bg-white border-[#cde0ca] font-bold gap-1.5"
              >
                {syncing ? <Loader2 className="size-3.5 animate-spin" /> : <RefreshCw className="size-3.5" />}
                Sync from Dodo
              </Button>
            )}
            {isPaid && (
              <a
                href={`/api/payments/${encodeURIComponent(selectedOrder.order_ref)}/invoice`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold"
              >
                <Download className="size-3.5" />
                Invoice PDF
              </a>
            )}
          </div>
        </div>

        {notice && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2 ${
              notice.type === "ok"
                ? "bg-[#ecfdf3] border-[#bbf7d0] text-[#166534]"
                : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
            }`}
          >
            <span className="inline-flex items-center gap-2">
              {notice.type === "ok" ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
              {notice.text}
            </span>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
              <X className="size-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#dce7d8] p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#52685d]">
              {meta.amountLabel}
            </div>
            <div className="font-display text-2xl font-extrabold text-[#15803d] mt-1">
              {formatCurrencyAmount(selectedOrder.final_amount, selectedOrder.currency)}
            </div>
            <div className="text-[11px] text-[#52685d] mt-1">
              Base: {formatCurrencyAmount(selectedOrder.base_amount, selectedOrder.currency)} · {selectedOrder.currency}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#dce7d8] p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#52685d]">
              Discounts &amp; Coins
            </div>
            <div className="font-display text-2xl font-extrabold text-[#ea580c] mt-1">
              −{formatCurrencyAmount(selectedOrder.promo_discount + selectedOrder.coins_discount, selectedOrder.currency)}
            </div>
            <div className="text-[11px] text-[#52685d] mt-1">
              {selectedOrder.promo_code ? `Promo ${selectedOrder.promo_code}` : "No promo"} ·{" "}
              {selectedOrder.coins_used > 0
                ? `${selectedOrder.coins_used} coins (${selectedOrder.coins_status})`
                : "0 coins"}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#dce7d8] p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#52685d]">
              Plan &amp; Term Validity
            </div>
            <div className="font-display text-xl font-extrabold text-[#1d352a] mt-1 capitalize">
              {selectedOrder.plan_tier} ({selectedOrder.billing_cycle})
            </div>
            <div className="text-[11px] text-[#52685d] mt-1">
              {selectedOrder.plan_expires_at
                ? `Valid until ${fmtLocal(selectedOrder.plan_expires_at)}`
                : "Not activated"}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4">
            <div className="font-display text-sm font-extrabold text-[#1d352a] inline-flex items-center gap-2">
              <CreditCard className="size-4 text-[#ea580c]" />
              <span>Payment Method, Card &amp; Gateway Telemetry</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {detailRows.map((row) => (
                <div
                  key={row.label}
                  className="rounded-xl bg-[#f7faf5] border border-[#edf3eb] p-3"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                    {row.label}
                  </div>
                  {row.href ? (
                    <a
                      href={row.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#ea580c] hover:underline mt-1"
                    >
                      <span>{row.value}</span>
                      <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    <div
                      className={`mt-1 text-[#1d352a] break-all ${
                        row.mono ? "font-measure font-bold text-[11px]" : "font-semibold"
                      }`}
                    >
                      {row.value}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            {selectedUser && (
              <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-2.5 text-xs">
                <div className="font-display text-sm font-extrabold text-[#1d352a] inline-flex items-center gap-2">
                  <UserCheck className="size-4 text-[#16a34a]" />
                  <span>Current Customer Account State</span>
                </div>
                <div className="space-y-1.5 text-[#52685d]">
                  <div>
                    Name: <strong className="text-[#1d352a]">{String(selectedUser.name || "")}</strong>
                  </div>
                  <div>
                    Email: <strong className="text-[#1d352a]">{String(selectedUser.email || "")}</strong>
                  </div>
                  <div>
                    Active Plan:{" "}
                    <strong className="uppercase text-[#15803d]">
                      {String(selectedUser.plan_tier || "free")} ({String(selectedUser.billing_cycle || "monthly")})
                    </strong>
                  </div>
                  <div>
                    Monthly Usage:{" "}
                    <strong className="font-measure text-[#1d352a]">
                      {Number(selectedUser.monthly_runs_used || 0)} checks used
                    </strong>
                  </div>
                  <div>
                    Green Coins Balance:{" "}
                    <strong className="font-measure text-[#15803d]">
                      {Number(selectedUser.green_coins || 0)} coins
                    </strong>
                  </div>
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-3 text-xs">
              <div className="font-display text-sm font-extrabold text-[#1d352a]">
                Manage Order &amp; Internal Note
              </div>
              <textarea
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Optional note (e.g. bank verification ref or refund reason)"
                className="w-full rounded-xl border border-[#cde0ca] bg-[#f7faf5] p-3 text-xs outline-none focus:border-[#ea580c]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={savingAction}
                  onClick={() => void handleManualAction()}
                  className="rounded-xl border-[#cde0ca] font-bold"
                >
                  Save Note
                </Button>
                {canModifyUnpaid && (
                  <>
                    <Button
                      size="sm"
                      disabled={savingAction}
                      onClick={() => void handleManualAction("succeeded")}
                      className="rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-bold"
                    >
                      Mark Paid &amp; Activate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={savingAction}
                      onClick={() => void handleManualAction("cancelled")}
                      className="rounded-xl border-[#fecaca] text-[#dc2626] font-bold"
                    >
                      Cancel Order
                    </Button>
                  </>
                )}
                {selectedOrder.status === "succeeded" && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={savingAction}
                    onClick={() => void handleManualAction("refunded")}
                    className="rounded-xl border-[#fecaca] text-[#dc2626] hover:bg-[#fef2f2] font-bold"
                  >
                    Record Refund &amp; Downgrade
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
            Billing &amp; Revenue
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
            Subscriptions &amp; Transactions
          </h1>
          <p className="text-sm text-[#52685d] mt-1">
            Inspect every Dodo Payments order, card last 4 digits, UPI/method details, coin deductions, promo codes, and PDF invoices.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={loading || refreshing}
          onClick={() => void loadOrders(true)}
          className="h-10 rounded-xl bg-white border-[#cde0ca] font-bold gap-1.5 px-4"
        >
          <RefreshCw className={`size-3.5 ${loading || refreshing ? "animate-spin" : ""}`} />
          {refreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {kpis && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
          {[
            {
              label: "Active Subscribers",
              val: String(kpis.activePro + kpis.activeBusiness),
              sub: `${kpis.activePro} Pro · ${kpis.activeBusiness} Business`,
              tone: "text-[#15803d]",
            },
            {
              label: "INR Revenue",
              val: formatCurrencyAmount(kpis.revenueInr, "INR"),
              sub: `${kpis.paidCount} paid orders`,
              tone: "text-[#1d352a]",
            },
            {
              label: "USD Revenue",
              val: formatCurrencyAmount(kpis.revenueUsd, "USD"),
              sub: "International",
              tone: "text-[#1d352a]",
            },
            {
              label: "Pending / Processing",
              val: String(kpis.pendingCount),
              sub: `${kpis.failedCount} failed · ${kpis.refundedCount} refunded`,
              tone: kpis.pendingCount > 0 ? "text-[#b45309]" : "text-[#52685d]",
            },
            {
              label: "Coins Redeemed",
              val: String(kpis.totalCoinsRedeemed),
              sub: "On paid upgrades",
              tone: "text-[#ea580c]",
            },
          ].map((c) => (
            <div key={c.label} className="rounded-2xl bg-white border border-[#dce7d8] p-4 shadow-2xs">
              <div className="text-[11px] font-bold text-[#52685d]">{c.label}</div>
              <div className={`font-measure text-xl font-extrabold mt-1 ${c.tone}`}>{c.val}</div>
              <div className="text-[11px] text-[#64748b] mt-0.5">{c.sub}</div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            placeholder="Search order ref, email, name, payment ID, card last 4, promo..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full h-9 pl-10 pr-8 rounded-full bg-white border border-[#cde0ca] text-xs text-[#1d352a] outline-none focus:border-[#ea580c]"
          />
          {q && (
            <button
              type="button"
              onClick={() => setQ("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <AdminSelect
          ariaLabel="Filter by status"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: "all", label: "All Statuses" },
            { value: "succeeded", label: "Paid" },
            { value: "processing", label: "Processing" },
            { value: "pending", label: "Pending" },
            { value: "failed", label: "Failed" },
            { value: "cancelled", label: "Cancelled" },
            { value: "expired", label: "Expired" },
            { value: "refunded", label: "Refunded" },
          ]}
        />

        <AdminSelect
          ariaLabel="Filter by plan"
          value={planFilter}
          onChange={setPlanFilter}
          options={[
            { value: "all", label: "All Plans" },
            { value: "pro", label: "Pro" },
            { value: "business", label: "Business" },
          ]}
        />

        <AdminSelect
          ariaLabel="Filter by gateway mode"
          value={envFilter}
          onChange={setEnvFilter}
          options={[
            { value: "all", label: "All Modes" },
            { value: "live_mode", label: "Live Mode" },
            { value: "test_mode", label: "Test Mode" },
          ]}
        />
      </div>

      <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#edf3eb] bg-[#f7faf5] text-[#52685d] uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4 font-bold">Order &amp; Customer</th>
                <th className="py-3 px-4 font-bold">Plan</th>
                <th className="py-3 px-4 font-bold">Payment Method</th>
                <th className="py-3 px-4 font-bold">Amount</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold">Date</th>
                <th className="py-3 px-4 font-bold text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f6ef]">
              {loading ? (
                [0, 1, 2, 3].map((i) => (
                  <tr key={i}>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-36" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-20" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-28" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-16" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-5 w-16" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-24" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-5 w-20 ml-auto" /></td>
                  </tr>
                ))
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#52685d]">
                    <Receipt className="size-7 text-[#94a3b8] mx-auto mb-2" />
                    No subscription transactions match the current filter.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const meta = getOrderStatusMeta(o.status);
                  return (
                    <tr key={o.id} className="hover:bg-[#fafcf8]">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#1d352a]">{o.customer_name}</div>
                        <div className="text-[11px] text-[#52685d]">{o.user_email}</div>
                        <div className="font-measure text-[10px] text-[#64748b] mt-0.5">
                          {o.order_ref}
                          {o.gateway_env === "test_mode" ? " · TEST" : ""}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold capitalize text-[#1d352a]">{o.plan_tier}</div>
                        <div className="text-[11px] text-[#52685d] capitalize">{o.billing_cycle}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#1d352a]">
                          {formatPaymentMethodLabel(o)}
                        </div>
                        {o.dodo_payment_id && (
                          <div className="font-measure text-[10px] text-[#64748b] truncate max-w-[160px]">
                            {o.dodo_payment_id}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-measure font-extrabold text-[#1d352a]">
                          {formatCurrencyAmount(o.final_amount, o.currency)}
                        </div>
                        {(o.promo_discount > 0 || o.coins_used > 0) && (
                          <div className="text-[10px] text-[#15803d] inline-flex items-center gap-1">
                            <Coins className="size-2.5" />
                            {[
                              o.promo_code ? o.promo_code : null,
                              o.coins_used > 0 ? `${o.coins_used}c` : null,
                            ]
                              .filter(Boolean)
                              .join(" + ")}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#52685d] whitespace-nowrap">
                        {fmtLocal(o.paid_at || o.created_at)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void openDetail(o.order_ref)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#fff5eb] hover:bg-[#ea580c] text-[#9a3412] hover:text-white border border-[#fdba74] px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer"
                        >
                          <span>View Detail</span>
                          <ChevronRight className="size-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
