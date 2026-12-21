"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Shimmer } from "@/components/ui/shimmer";
import { AdminSelect } from "./admin-select";
import {
  DEFAULT_SITE_SETTINGS,
  mergeSiteSettings,
  SiteSettings,
} from "@/lib/site-settings-types";

export function PaymentGatewaysPanel() {
  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/site-settings", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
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

  if (loading) {
    return (
      <div className="space-y-5 w-full">
        <div className="flex items-center justify-between">
          <Shimmer className="h-7 w-56" />
          <Shimmer className="h-9 w-36 rounded-full" />
        </div>
        <div className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4">
          <div className="flex items-center gap-3">
            <Shimmer className="size-12 rounded-xl" />
            <div className="space-y-2 flex-1">
              <Shimmer className="h-4 w-44" />
              <Shimmer className="h-3 w-72" />
            </div>
          </div>
          <Shimmer className="h-10 w-full rounded-xl" />
          <Shimmer className="h-10 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const dodo = settings.payments.dodo;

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
            Enable or disable checkout providers. When disabled, plan upgrades are locked across the site.
          </p>
        </div>
        <Button
          onClick={() => void handleSave()}
          disabled={saving}
          className="h-10 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 px-5 shadow-xs"
        >
          <Save className="size-4" />
          {saving ? "Saving..." : "Save Gateway Settings"}
        </Button>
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
              </div>
              <p className="text-xs text-[#52685d] mt-0.5">
                Handles Pro and Business subscription checkouts in INR and USD.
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="font-bold text-[#3d5448] block mb-1.5">Gateway Mode</label>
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
            <label htmlFor="dodo-pro-product-id" className="font-bold text-[#3d5448] block mb-1.5">
              Pro Plan Product ID
            </label>
            <input
              id="dodo-pro-product-id"
              name="proProductId"
              placeholder="pdt_pro_monthly"
              value={dodo.proProductId}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  payments: {
                    ...s.payments,
                    dodo: { ...s.payments.dodo, proProductId: e.target.value },
                  },
                }))
              }
              className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure text-[#1d352a] outline-none focus:border-[#ea580c]"
            />
          </div>

          <div>
            <label
              htmlFor="dodo-business-product-id"
              className="font-bold text-[#3d5448] block mb-1.5"
            >
              Business Plan Product ID
            </label>
            <input
              id="dodo-business-product-id"
              name="businessProductId"
              placeholder="pdt_business_monthly"
              value={dodo.businessProductId}
              onChange={(e) =>
                setSettings((s) => ({
                  ...s,
                  payments: {
                    ...s.payments,
                    dodo: { ...s.payments.dodo, businessProductId: e.target.value },
                  },
                }))
              }
              className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure text-[#1d352a] outline-none focus:border-[#ea580c]"
            />
          </div>
        </div>

        <div className="text-xs">
          <label htmlFor="dodo-disabled-message" className="font-bold text-[#3d5448] block mb-1.5">
            Paused Checkout Notice (shown to visitors when disabled)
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
