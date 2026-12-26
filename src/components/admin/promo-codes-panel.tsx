"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Pencil,
  Percent,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Shimmer } from "@/components/ui/shimmer";
import { AdminSelect } from "@/components/admin/admin-select";
import { AdminDatePicker } from "@/components/admin/admin-date-picker";
import type { PromoCodeRecord } from "@/lib/server/promo";

interface PromoFormState {
  id: number | null;
  code: string;
  description: string;
  discount_type: "percent" | "fixed";
  percent_value: string;
  max_discount_inr: string;
  max_discount_usd: string;
  fixed_amount_inr: string;
  fixed_amount_usd: string;
  min_order_inr: string;
  min_order_usd: string;
  applicable_plans: "all" | "pro" | "business";
  applicable_cycles: "all" | "monthly" | "yearly";
  usage_limit: string;
  per_user_limit: string;
  expires_at: string;
  is_active: boolean;
}

const EMPTY_FORM: PromoFormState = {
  id: null,
  code: "",
  description: "",
  discount_type: "percent",
  percent_value: "15",
  max_discount_inr: "",
  max_discount_usd: "",
  fixed_amount_inr: "10",
  fixed_amount_usd: "1",
  min_order_inr: "",
  min_order_usd: "",
  applicable_plans: "all",
  applicable_cycles: "all",
  usage_limit: "",
  per_user_limit: "1",
  expires_at: "",
  is_active: true,
};

export function PromoCodesPanel() {
  const [promos, setPromos] = useState<PromoCodeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<PromoFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PromoCodeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadPromos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/promo", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setPromos(data.promoCodes || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPromos();
  }, [loadPromos]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p: PromoCodeRecord) => {
    setForm({
      id: p.id,
      code: p.code,
      description: p.description || "",
      discount_type: p.discount_type === "fixed" ? "fixed" : "percent",
      percent_value: String(p.percent_value ?? 0),
      max_discount_inr: p.max_discount_inr != null ? String(p.max_discount_inr) : "",
      max_discount_usd: p.max_discount_usd != null ? String(p.max_discount_usd) : "",
      fixed_amount_inr: String(p.fixed_amount_inr ?? 0),
      fixed_amount_usd: String(p.fixed_amount_usd ?? 0),
      min_order_inr: p.min_order_inr && Number(p.min_order_inr) > 0 ? String(p.min_order_inr) : "",
      min_order_usd: p.min_order_usd && Number(p.min_order_usd) > 0 ? String(p.min_order_usd) : "",
      applicable_plans: p.applicable_plans || "all",
      applicable_cycles: p.applicable_cycles || "all",
      usage_limit: p.usage_limit != null ? String(p.usage_limit) : "",
      per_user_limit: p.per_user_limit != null ? String(p.per_user_limit) : "",
      expires_at: p.expires_at ? String(p.expires_at).slice(0, 10) : "",
      is_active: Boolean(p.is_active),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const payload = {
        ...(form.id ? { id: form.id } : {}),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        discount_type: form.discount_type,
        percent_value: Number(form.percent_value) || 0,
        max_discount_inr: form.max_discount_inr ? Number(form.max_discount_inr) : null,
        max_discount_usd: form.max_discount_usd ? Number(form.max_discount_usd) : null,
        fixed_amount_inr: Number(form.fixed_amount_inr) || 0,
        fixed_amount_usd: Number(form.fixed_amount_usd) || 0,
        min_order_inr: Number(form.min_order_inr) || 0,
        min_order_usd: Number(form.min_order_usd) || 0,
        applicable_plans: form.applicable_plans,
        applicable_cycles: form.applicable_cycles,
        usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
        per_user_limit: form.per_user_limit ? Number(form.per_user_limit) : null,
        expires_at: form.expires_at || null,
        is_active: form.is_active,
      };
      const res = await fetch("/api/admin/promo", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save promo code.");
      setModalOpen(false);
      setNotice({
        type: "ok",
        text: form.id ? `Updated promo code ${payload.code}.` : `Created promo code ${payload.code}.`,
      });
      await loadPromos();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Save failed." });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (p: PromoCodeRecord, next: boolean) => {
    setNotice(null);
    const res = await fetch("/api/admin/promo", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: p.id, is_active: next }),
    });
    if (res.ok) {
      setPromos((prev) => prev.map((row) => (row.id === p.id ? { ...row, is_active: next } : row)));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/promo?id=${deleteTarget.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete promo code.");
      setNotice({ type: "ok", text: `Deleted promo code ${deleteTarget.code}.` });
      setDeleteTarget(null);
      await loadPromos();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Delete failed." });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
            Discounts &amp; Campaigns
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
            Promo Codes
          </h1>
          <p className="text-sm text-[#52685d] mt-1">
            Create percentage or fixed INR (₹) &amp; USD ($) discount coupons with plan, cycle, usage, and expiry controls.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadPromos()}
            className="h-10 rounded-xl bg-white border-[#cde0ca] font-bold gap-1.5 px-4"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </Button>
          <Button
            onClick={openCreate}
            className="h-10 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-1.5 px-4 shadow-xs"
          >
            <Plus className="size-4" />
            New Promo Code
          </Button>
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

      <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#edf3eb] bg-[#f7faf5] text-[#52685d] uppercase text-[10px] tracking-wider">
                <th className="py-3 px-4 font-bold">Code</th>
                <th className="py-3 px-4 font-bold">Discount (INR / USD)</th>
                <th className="py-3 px-4 font-bold">Target</th>
                <th className="py-3 px-4 font-bold">Usage</th>
                <th className="py-3 px-4 font-bold">Expiry</th>
                <th className="py-3 px-4 font-bold">Status</th>
                <th className="py-3 px-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f6ef]">
              {loading ? (
                [0, 1, 2].map((i) => (
                  <tr key={i}>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-24" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-32" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-24" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-16" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-4 w-20" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-5 w-14" /></td>
                    <td className="py-3.5 px-4"><Shimmer className="h-5 w-16 ml-auto" /></td>
                  </tr>
                ))
              ) : promos.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#52685d]">
                    No promo codes created yet. Click <strong>New Promo Code</strong> to create your first coupon.
                  </td>
                </tr>
              ) : (
                promos.map((p) => {
                  const expired = Boolean(p.expires_at && Date.parse(p.expires_at) <= Date.now());
                  return (
                    <tr key={p.id} className="hover:bg-[#fafcf8]">
                      <td className="py-3 px-4">
                        <div className="font-measure font-extrabold text-sm text-[#1d352a]">{p.code}</div>
                        {p.description && (
                          <div className="text-[11px] text-[#52685d] truncate max-w-[220px]">
                            {p.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {p.discount_type === "percent" ? (
                          <div>
                            <span className="font-measure font-extrabold text-[#ea580c]">
                              {Number(p.percent_value)}% OFF
                            </span>
                            {(p.max_discount_inr || p.max_discount_usd) && (
                              <div className="text-[10px] text-[#52685d] font-measure">
                                Cap:{" "}
                                {[
                                  p.max_discount_inr ? `₹${p.max_discount_inr}` : null,
                                  p.max_discount_usd ? `$${p.max_discount_usd}` : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="font-measure font-bold text-[#15803d]">
                            {[
                              Number(p.fixed_amount_inr) > 0 ? `₹${p.fixed_amount_inr} OFF` : null,
                              Number(p.fixed_amount_usd) > 0 ? `$${p.fixed_amount_usd} OFF` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                        {(Number(p.min_order_inr) > 0 || Number(p.min_order_usd) > 0) && (
                          <div className="text-[10px] text-[#64748b] font-measure">
                            Min:{" "}
                            {[
                              Number(p.min_order_inr) > 0 ? `₹${p.min_order_inr}` : null,
                              Number(p.min_order_usd) > 0 ? `$${p.min_order_usd}` : null,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold capitalize text-[#1d352a]">
                          {p.applicable_plans === "all" ? "All Plans" : `${p.applicable_plans} Plan`}
                        </div>
                        <div className="text-[11px] text-[#52685d] capitalize">
                          {p.applicable_cycles === "all" ? "Monthly & Yearly" : `${p.applicable_cycles} only`}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-measure">
                        <div className="font-bold text-[#1d352a]">
                          {p.used_count} / {p.usage_limit ?? "∞"}
                        </div>
                        <div className="text-[10px] text-[#52685d]">
                          Per user: {p.per_user_limit ?? "∞"}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {p.expires_at ? (
                          <span className={expired ? "text-[#dc2626] font-bold" : "text-[#52685d]"}>
                            {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
                              new Date(p.expires_at)
                            )}
                            {expired ? " (Expired)" : ""}
                          </span>
                        ) : (
                          <span className="text-[#64748b]">No expiry</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <Switch
                            size="sm"
                            checked={p.is_active}
                            onCheckedChange={(v) => void handleToggleActive(p, v)}
                          />
                          <span
                            className={`text-[10px] font-bold ${
                              p.is_active && !expired ? "text-[#15803d]" : "text-[#64748b]"
                            }`}
                          >
                            {p.is_active ? (expired ? "Expired" : "Active") : "Paused"}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            aria-label={`Edit ${p.code}`}
                            className="size-8 rounded-lg border border-[#dce7d8] bg-white hover:border-[#ea580c] text-[#52685d] hover:text-[#ea580c] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            aria-label={`Delete ${p.code}`}
                            className="size-8 rounded-lg border border-[#fecaca] bg-white hover:bg-[#fef2f2] text-[#dc2626] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f1f18]/45 backdrop-blur-[2px]"
          onClick={() => {
            if (!saving) setModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-white border border-[#dce7d8] shadow-2xl overflow-hidden text-[#1d352a]"
          >
            <div className="px-6 py-4 border-b border-[#edf3eb] bg-[#fafcf8] flex items-center justify-between">
              <div className="inline-flex items-center gap-2 font-display text-base font-extrabold">
                <Tag className="size-4 text-[#ea580c]" />
                <span>{form.id ? "Edit Promo Code" : "Create New Promo Code"}</span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="size-8 rounded-xl border border-[#dce7d8] bg-white flex items-center justify-center cursor-pointer"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Promo Code *</label>
                  <input
                    required
                    placeholder="LAUNCH20"
                    value={form.code}
                    onChange={(e) =>
                      setForm((s) => ({
                        ...s,
                        code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""),
                      }))
                    }
                    className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold uppercase tracking-wider"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Description</label>
                  <input
                    placeholder="Launch offer for Indian students"
                    value={form.description}
                    onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#3d5448] block mb-1.5">Discount Type</label>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#f7faf5] border border-[#dce7d8]">
                  <button
                    type="button"
                    onClick={() => setForm((s) => ({ ...s, discount_type: "percent" }))}
                    className={`h-9 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      form.discount_type === "percent"
                        ? "bg-[#ea580c] text-white"
                        : "text-[#52685d] hover:text-[#1d352a]"
                    }`}
                  >
                    <Percent className="size-3.5" />
                    Percentage (%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((s) => ({ ...s, discount_type: "fixed" }))}
                    className={`h-9 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      form.discount_type === "fixed"
                        ? "bg-[#16a34a] text-white"
                        : "text-[#52685d] hover:text-[#1d352a]"
                    }`}
                  >
                    Fixed Amount (₹ &amp; $)
                  </button>
                </div>
              </div>

              {form.discount_type === "percent" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="font-bold text-[#3d5448] block mb-1">Discount % *</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step="0.5"
                      required
                      value={form.percent_value}
                      onChange={(e) => setForm((s) => ({ ...s, percent_value: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#3d5448] block mb-1">Max Cap INR (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      placeholder="Optional"
                      value={form.max_discount_inr}
                      onChange={(e) => setForm((s) => ({ ...s, max_discount_inr: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#3d5448] block mb-1">Max Cap USD ($)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      placeholder="Optional"
                      value={form.max_discount_usd}
                      onChange={(e) => setForm((s) => ({ ...s, max_discount_usd: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-[#3d5448] block mb-1">Fixed Discount INR (₹)</label>
                    <input
                      type="number"
                      min={0}
                      step="1"
                      placeholder="15"
                      value={form.fixed_amount_inr}
                      onChange={(e) => setForm((s) => ({ ...s, fixed_amount_inr: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-[#3d5448] block mb-1">Fixed Discount USD ($)</label>
                    <input
                      type="number"
                      min={0}
                      step="0.25"
                      placeholder="1"
                      value={form.fixed_amount_usd}
                      onChange={(e) => setForm((s) => ({ ...s, fixed_amount_usd: e.target.value }))}
                      className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Min Order INR (₹)</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="0 (no minimum)"
                    value={form.min_order_inr}
                    onChange={(e) => setForm((s) => ({ ...s, min_order_inr: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Min Order USD ($)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    placeholder="0 (no minimum)"
                    value={form.min_order_usd}
                    onChange={(e) => setForm((s) => ({ ...s, min_order_usd: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Applicable Plans</label>
                  <AdminSelect
                    variant="field"
                    ariaLabel="Applicable plans"
                    value={form.applicable_plans}
                    onChange={(v) =>
                      setForm((s) => ({ ...s, applicable_plans: v as "all" | "pro" | "business" }))
                    }
                    options={[
                      { value: "all", label: "All Paid Plans (Pro & Business)" },
                      { value: "pro", label: "Pro Plan Only" },
                      { value: "business", label: "Business Plan Only" },
                    ]}
                  />
                </div>
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Billing Cycle</label>
                  <AdminSelect
                    variant="field"
                    ariaLabel="Applicable billing cycles"
                    value={form.applicable_cycles}
                    onChange={(v) =>
                      setForm((s) => ({ ...s, applicable_cycles: v as "all" | "monthly" | "yearly" }))
                    }
                    options={[
                      { value: "all", label: "Monthly & Yearly" },
                      { value: "monthly", label: "Monthly Only" },
                      { value: "yearly", label: "Yearly Only" },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Global Usage Limit</label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    value={form.usage_limit}
                    onChange={(e) => setForm((s) => ({ ...s, usage_limit: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Per-User Limit</label>
                  <input
                    type="number"
                    min={1}
                    placeholder="1"
                    value={form.per_user_limit}
                    onChange={(e) => setForm((s) => ({ ...s, per_user_limit: e.target.value }))}
                    className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#3d5448] block mb-1">Expiry Date</label>
                  <AdminDatePicker
                    value={form.expires_at}
                    onChange={(iso) => setForm((s) => ({ ...s, expires_at: iso }))}
                    placeholder="No expiry"
                    align="right"
                    className="w-full"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-4 py-3 cursor-pointer">
                <span className="font-bold text-[#1d352a]">Active immediately</span>
                <Switch
                  checked={form.is_active}
                  onCheckedChange={(v) => setForm((s) => ({ ...s, is_active: v }))}
                />
              </label>
            </div>

            <div className="px-6 py-4 border-t border-[#edf3eb] bg-[#fafcf8] flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setModalOpen(false)}
                className="h-10 rounded-xl bg-white border-[#cde0ca] font-bold px-4"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="h-10 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-5 gap-1.5"
              >
                {saving && <Loader2 className="size-4 animate-spin" />}
                <span>{form.id ? "Save Promo Code" : "Create Promo Code"}</span>
              </Button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f1f18]/45 backdrop-blur-[2px]"
          onClick={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-white border border-[#dce7d8] shadow-2xl p-6 space-y-4 text-[#1d352a]"
          >
            <div className="flex items-center gap-3">
              <span className="size-10 rounded-2xl bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] flex items-center justify-center shrink-0">
                <Trash2 className="size-5" />
              </span>
              <div>
                <h3 className="font-display text-base font-extrabold">Delete {deleteTarget.code}?</h3>
                <p className="text-xs text-[#52685d]">This promo code will stop working immediately.</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)} className="rounded-xl">
                Cancel
              </Button>
              <Button
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold"
              >
                {deleting ? "Deleting..." : "Delete Promo"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
