"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  PlugZap,
  Save,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Shimmer } from "@/components/ui/shimmer";
import { AdminSelect } from "./admin-select";
import {
  DEFAULT_SITE_SETTINGS,
  mergeSiteSettings,
  SiteSettings,
} from "@/lib/site-settings-types";

interface DodoProductSummary {
  product_id: string;
  name: string;
  price?: number | null;
  currency?: string | null;
  is_recurring?: boolean;
  pay_what_you_want?: boolean;
}

export function PaymentGatewaysPanel() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [products, setProducts] = useState<DodoProductSummary[]>([]);
  const [testing, setTesting] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const webhookUrl = "https://tryprepress.xyz/api/webhooks/dodo";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const settingsRes = await fetch("/api/admin/site-settings", { cache: "no-store" });
      if (settingsRes.ok) {
        const data = await settingsRes.json();
        setSettings(mergeSiteSettings(data.settings));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/site-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save gateway settings.");
      setSettings(mergeSiteSettings(data.settings));
      setFeedback({
        type: "ok",
        text: "Payment gateway settings saved and reflected live across Pricing and Checkout.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Could not save payment settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const env = settings.payments.dodo.environment;
      const res = await fetch(`/api/admin/dodo/status?testConnection=1&env=${env}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!data.ok) {
        setProducts([]);
        setFeedback({ type: "err", text: data.error || "Could not connect to Dodo Payments." });
        return;
      }
      setProducts(data.products || []);
      setFeedback({
        type: "ok",
        text: `Connected to Dodo Payments (${env === "live_mode" ? "Live" : "Test"} Mode). Loaded ${(data.products || []).length} products.`,
      });
    } catch {
      setFeedback({ type: "err", text: "Connection check failed." });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5 w-full">
        <div className="flex items-center justify-between">
          <Shimmer className="h-7 w-56" />
          <Shimmer className="h-9 w-36 rounded-full" />
        </div>
        <div className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4">
          <Shimmer className="h-12 w-full rounded-xl" />
          <Shimmer className="h-10 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const dodo = settings.payments.dodo;
  const isLive = dodo.environment === "live_mode";
  const activeBucketKey = isLive ? "liveProducts" : "testProducts";
  const activeBucket = isLive ? dodo.liveProducts : dodo.testProducts;

  const setProductField = (
    field: "proMonthly" | "proYearly" | "businessMonthly" | "businessYearly",
    val: string
  ) => {
    setSettings((s) => ({
      ...s,
      payments: {
        ...s.payments,
        dodo: {
          ...s.payments.dodo,
          [activeBucketKey]: {
            ...s.payments.dodo[activeBucketKey],
            [field]: val,
          },
        },
      },
    }));
  };

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
            Commerce
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
            Payment Gateways
          </h1>
          <p className="text-sm text-[#52685d] mt-1">
            Configure Dodo Payments in Test Mode first, verify all checkout and webhook flows, then switch to Live Production.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => void handleTestConnection()}
            disabled={testing}
            className="h-10 rounded-xl bg-white border-[#cde0ca] font-bold gap-1.5 px-4"
          >
            {testing ? <Loader2 className="size-4 animate-spin" /> : <PlugZap className="size-4 text-[#16a34a]" />}
            Test &amp; Load Products
          </Button>
          <Button
            onClick={() => void handleSave()}
            disabled={saving}
            className="h-10 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 px-5 shadow-xs"
          >
            <Save className="size-4" />
            {saving ? "Saving..." : "Save Gateway Settings"}
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-[#ecfdf3] border-[#bbf7d0] text-[#166534]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="size-4 shrink-0" />
          ) : (
            <AlertTriangle className="size-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <section className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-5 shadow-2xs">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#edf3eb]">
          <div className="flex items-center gap-3.5">
            <div className="size-12 rounded-xl bg-[#f7faf5] border border-[#dce7d8] flex items-center justify-center shrink-0 p-1.5 shadow-2xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/dodo-payments.svg"
                alt="Dodo Payments"
                width={34}
                height={34}
                className="size-8 object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-display text-base font-extrabold text-[#1d352a]">
                  Dodo Payments
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    dodo.enabled
                      ? "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                      : "bg-[#f1f5f9] text-[#52685d]"
                  }`}
                >
                  {dodo.enabled ? "Active" : "Disabled"}
                </span>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    isLive
                      ? "bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]"
                      : "bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]"
                  }`}
                >
                  {isLive ? "Live Production" : "Test Mode"}
                </span>
              </div>
              <p className="text-xs text-[#52685d] mt-0.5">
                One-time Pro &amp; Business term checkouts (UPI, RuPay, Cards) in INR and USD — no autopay.
              </p>
            </div>
          </div>
          <Switch
            checked={dodo.enabled}
            onCheckedChange={(v) =>
              setSettings((s) => ({
                ...s,
                payments: { ...s.payments, dodo: { ...s.payments.dodo, enabled: v } },
              }))
            }
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="font-bold text-[#3d5448] block mb-1.5">Active Gateway Mode</label>
            <AdminSelect
              variant="field"
              ariaLabel="Dodo Payments gateway mode"
              value={dodo.environment}
              onChange={(val) =>
                setSettings((s) => ({
                  ...s,
                  payments: {
                    ...s.payments,
                    dodo: {
                      ...s.payments.dodo,
                      environment: val as "test_mode" | "live_mode",
                    },
                  },
                }))
              }
              options={[
                { value: "test_mode", label: "Test Mode (Sandbox)" },
                { value: "live_mode", label: "Live Production" },
              ]}
            />
          </div>

          <div>
            <label className="font-bold text-[#3d5448] block mb-1.5">
              Dodo Webhook Endpoint URL
            </label>
            <div className="flex items-center gap-2">
              <code className="flex-1 h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 flex items-center font-measure text-[11px] text-[#1d352a] truncate">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(webhookUrl);
                  setCopiedWebhook(true);
                  setTimeout(() => setCopiedWebhook(false), 1500);
                }}
                className="size-9 rounded-xl border border-[#cde0ca] bg-white hover:border-[#ea580c] flex items-center justify-center text-[#52685d] cursor-pointer shrink-0"
              >
                {copiedWebhook ? <Check className="size-4 text-[#16a34a]" /> : <Copy className="size-4" />}
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-3 pt-2 border-t border-[#edf3eb]">
          <div className="text-xs font-extrabold text-[#1d352a]">
            {isLive ? "Live Mode" : "Test Mode"} One-Time Product IDs
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Pro Monthly</label>
              <input
                placeholder="pdt_..."
                value={activeBucket.proMonthly}
                onChange={(e) => setProductField("proMonthly", e.target.value)}
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure text-[#1d352a] outline-none focus:border-[#ea580c]"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Pro Yearly</label>
              <input
                placeholder="pdt_..."
                value={activeBucket.proYearly}
                onChange={(e) => setProductField("proYearly", e.target.value)}
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure text-[#1d352a] outline-none focus:border-[#ea580c]"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Business Monthly</label>
              <input
                placeholder="pdt_..."
                value={activeBucket.businessMonthly}
                onChange={(e) => setProductField("businessMonthly", e.target.value)}
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure text-[#1d352a] outline-none focus:border-[#ea580c]"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Business Yearly</label>
              <input
                placeholder="pdt_..."
                value={activeBucket.businessYearly}
                onChange={(e) => setProductField("businessYearly", e.target.value)}
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure text-[#1d352a] outline-none focus:border-[#ea580c]"
              />
            </div>
          </div>
        </div>

        {products.length > 0 && (
          <div className="rounded-2xl bg-[#f7faf5] border border-[#dce7d8] p-4 space-y-2.5 text-xs">
            <div className="font-bold text-[#1d352a]">
              Loaded Dodo Products ({isLive ? "Live" : "Test"} Mode) — Click to assign:
            </div>
            <div className="space-y-2 max-h-[220px] overflow-y-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {products.map((p) => (
                <div
                  key={p.product_id}
                  className="rounded-xl bg-white border border-[#dce7d8] p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-bold text-[#1d352a]">{p.name}</div>
                    <div className="font-measure text-[10px] text-[#52685d]">
                      {p.product_id}
                      {p.price != null ? ` · ${(p.price / 100).toFixed(2)} ${p.currency || ""}` : ""}
                      {p.is_recurring ? " · Recurring" : " · One-time"}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["proMonthly", "Pro Mo"],
                        ["proYearly", "Pro Yr"],
                        ["businessMonthly", "Biz Mo"],
                        ["businessYearly", "Biz Yr"],
                      ] as const
                    ).map(([slot, label]) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setProductField(slot, p.product_id)}
                        className="px-2.5 py-1 rounded-full bg-[#fff5eb] hover:bg-[#ea580c] text-[#9a3412] hover:text-white border border-[#fdba74] text-[10px] font-bold cursor-pointer transition-colors"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-xs">
          <label htmlFor="dodo-disabled-message" className="font-bold text-[#3d5448] block mb-1.5">
            Paused Checkout Notice (leave empty to hide banner when disabled)
          </label>
          <input
            id="dodo-disabled-message"
            name="disabledMessage"
            value={settings.payments.disabledMessage}
            onChange={(e) =>
              setSettings((s) => ({
                ...s,
                payments: { ...s.payments, disabledMessage: e.target.value },
              }))
            }
            className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3.5 text-[#1d352a] outline-none focus:border-[#ea580c]"
          />
        </div>
      </section>
    </div>
  );
}
