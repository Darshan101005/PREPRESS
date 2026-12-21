"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Eye,
  EyeOff,
  Globe,
  Lock,
  Save,
  Sliders,
  Wrench,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Shimmer } from "@/components/ui/shimmer";
import {
  DEFAULT_SITE_SETTINGS,
  mergeSiteSettings,
  SiteSettings,
} from "@/lib/site-settings-types";
import { PREPRESS_TOOLS, ToolSlug } from "@/lib/tools-catalog";

export function ManageWebsitePanel() {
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
      if (!res.ok) throw new Error(data.error || "Could not save settings.");
      setSettings(mergeSiteSettings(data.settings));
      setFeedback({
        type: "ok",
        text: "Website configuration saved. Changes are now live for all visitors.",
      });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to save settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <Shimmer className="h-8 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Shimmer className="h-64 w-full rounded-2xl" />
          <Shimmer className="h-64 w-full rounded-2xl" />
          <Shimmer className="h-72 w-full rounded-2xl lg:col-span-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
            Configuration
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
            Manage Website
          </h1>
          <p className="text-sm text-[#52685d] mt-1">
            Control live pricing, check quotas, Green Coins values, tool visibility, and maintenance mode directly from Supabase.
          </p>
        </div>
        <Button
          disabled={saving}
          onClick={() => void handleSave()}
          className="h-10 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-5 gap-2 shadow-xs"
        >
          <Save className="size-4" />
          <span>{saving ? "Saving Changes..." : "Save All Changes"}</span>
        </Button>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center gap-2 ${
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
          <span className="font-semibold">{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#edf3eb]">
            <div className="flex items-center gap-2.5">
              <div className="size-9 rounded-xl bg-[#fff5eb] border border-[#fdba74] flex items-center justify-center">
                <Wrench className="size-4 text-[#ea580c]" />
              </div>
              <div>
                <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
                  Website Maintenance Mode
                </h2>
                <p className="text-[11px] text-[#52685d]">
                  Blocks customer routes while keeping /admin accessible.
                </p>
              </div>
            </div>
            <Switch
              checked={settings.maintenance.enabled}
              onCheckedChange={(v) =>
                setSettings((s) => ({
                  ...s,
                  maintenance: { ...s.maintenance, enabled: v },
                }))
              }
            />
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">
                Maintenance Notice Message
              </label>
              <textarea
                rows={3}
                value={settings.maintenance.message}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    maintenance: { ...s.maintenance, message: e.target.value },
                  }))
                }
                className="w-full rounded-xl border border-[#cde0ca] bg-[#f7faf5] p-3 text-xs outline-none focus:border-[#ea580c]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-[#3d5448] block mb-1">
                  Window Start (optional)
                </label>
                <input
                  type="datetime-local"
                  value={settings.maintenance.from}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      maintenance: { ...s.maintenance, from: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-2.5 font-measure text-[11px]"
                />
              </div>
              <div>
                <label className="font-bold text-[#3d5448] block mb-1">
                  Window End (optional)
                </label>
                <input
                  type="datetime-local"
                  value={settings.maintenance.to}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      maintenance: { ...s.maintenance, to: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-2.5 font-measure text-[11px]"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#edf3eb]">
            <div className="size-9 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] flex items-center justify-center">
              <Globe className="size-4 text-[#16a34a]" />
            </div>
            <div>
              <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
                Site Controls &amp; Announcement Bar
              </h2>
              <p className="text-[11px] text-[#52685d]">
                Global registration lock, banner notices, and support address.
              </p>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="font-bold text-[#1d352a]">Allow New User Signups</div>
                <div className="text-[11px] text-[#52685d]">
                  Turn off to temporarily pause new email registrations.
                </div>
              </div>
              <Switch
                checked={settings.site.allowNewSignups}
                onCheckedChange={(v) =>
                  setSettings((s) => ({ ...s, site: { ...s.site, allowNewSignups: v } }))
                }
              />
            </label>

            <label className="flex items-center justify-between rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-3.5 py-2.5 cursor-pointer">
              <div>
                <div className="font-bold text-[#1d352a]">Show Top Announcement Banner</div>
                <div className="text-[11px] text-[#52685d]">
                  Displays a site-wide green bar above the header.
                </div>
              </div>
              <Switch
                checked={settings.site.announcementEnabled}
                onCheckedChange={(v) =>
                  setSettings((s) => ({
                    ...s,
                    site: { ...s.site, announcementEnabled: v },
                  }))
                }
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-[#3d5448] block mb-1">
                  Announcement Text
                </label>
                <input
                  placeholder="e.g. Save 10% on annual Pro & Business plans"
                  value={settings.site.announcementText}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      site: { ...s.site, announcementText: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3"
                />
              </div>
              <div>
                <label className="font-bold text-[#3d5448] block mb-1">
                  Support Email
                </label>
                <input
                  type="email"
                  value={settings.site.supportEmail}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      site: { ...s.site, supportEmail: e.target.value },
                    }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-2 rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
          <div className="flex items-center gap-2.5 pb-3 border-b border-[#edf3eb]">
            <div className="size-9 rounded-xl bg-[#fff5eb] border border-[#fdba74] flex items-center justify-center">
              <Coins className="size-4 text-[#ea580c]" />
            </div>
            <div>
              <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
                Pricing, Check Quotas &amp; Green Coins
              </h2>
              <p className="text-[11px] text-[#52685d]">
                INR shown in India, USD shown globally. Updates both UI and server enforcement.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Pro Monthly (INR ₹)</label>
              <input
                type="number"
                min={0}
                value={settings.pricing.proPriceInr}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, proPriceInr: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">
                Pro Yearly Total (INR ₹)
              </label>
              <input
                type="number"
                min={0}
                value={settings.pricing.proYearlyInr}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, proYearlyInr: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
              <span className="text-[10px] font-measure text-[#52685d]">
                ~₹{Math.round(settings.pricing.proYearlyInr / 12)}/mo ·{" "}
                {settings.pricing.proPriceInr > 0
                  ? Math.max(
                      0,
                      Math.round(
                        (1 - settings.pricing.proYearlyInr / (settings.pricing.proPriceInr * 12)) *
                          100
                      )
                    )
                  : 0}
                % off
              </span>
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Business Monthly (INR ₹)</label>
              <input
                type="number"
                min={0}
                value={settings.pricing.businessPriceInr}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, businessPriceInr: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">
                Business Yearly Total (INR ₹)
              </label>
              <input
                type="number"
                min={0}
                value={settings.pricing.businessYearlyInr}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: {
                      ...s.pricing,
                      businessYearlyInr: Number(e.target.value) || 0,
                    },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
              <span className="text-[10px] font-measure text-[#52685d]">
                ~₹{Math.round(settings.pricing.businessYearlyInr / 12)}/mo ·{" "}
                {settings.pricing.businessPriceInr > 0
                  ? Math.max(
                      0,
                      Math.round(
                        (1 -
                          settings.pricing.businessYearlyInr /
                            (settings.pricing.businessPriceInr * 12)) *
                          100
                      )
                    )
                  : 0}
                % off
              </span>
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Pro Monthly (USD $)</label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={settings.pricing.proPriceUsd}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, proPriceUsd: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Pro Yearly Total (USD $)</label>
              <input
                type="number"
                min={0}
                step={1}
                value={settings.pricing.proYearlyUsd}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, proYearlyUsd: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Business Monthly (USD $)</label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={settings.pricing.businessPriceUsd}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, businessPriceUsd: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Business Yearly Total (USD $)</label>
              <input
                type="number"
                min={0}
                step={1}
                value={settings.pricing.businessYearlyUsd}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, businessYearlyUsd: Number(e.target.value) || 0 },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Starter Checks / Day</label>
              <input
                type="number"
                min={1}
                value={settings.pricing.starterDailyChecks}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, starterDailyChecks: Math.max(1, Number(e.target.value) || 1) },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Pro Checks / Month</label>
              <input
                type="number"
                min={1}
                value={settings.pricing.proMonthlyChecks}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: { ...s.pricing, proMonthlyChecks: Math.max(1, Number(e.target.value) || 1) },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Business Checks / Mo</label>
              <input
                type="number"
                min={1}
                value={settings.pricing.businessMonthlyChecks}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    pricing: {
                      ...s.pricing,
                      businessMonthlyChecks: Math.max(1, Number(e.target.value) || 1),
                    },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Starter Coins / Check</label>
              <input
                type="number"
                min={0}
                value={settings.coins.freePerCheck}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    coins: { ...s.coins, freePerCheck: Math.max(0, Number(e.target.value) || 0) },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div>
              <label className="font-bold text-[#3d5448] block mb-1">Paid Coins / Check</label>
              <input
                type="number"
                min={0}
                value={settings.coins.paidPerCheck}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    coins: { ...s.coins, paidPerCheck: Math.max(0, Number(e.target.value) || 0) },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
            <div className="col-span-2 sm:col-span-1 lg:col-span-2">
              <label className="font-bold text-[#3d5448] block mb-1">
                Coins Required to Redeem +1 Check (All Tiers)
              </label>
              <input
                type="number"
                min={1}
                value={settings.coins.redeemCost}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    coins: { ...s.coins, redeemCost: Math.max(1, Number(e.target.value) || 1) },
                  }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
              />
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
        <div className="flex items-center gap-2.5 pb-3 border-b border-[#edf3eb]">
          <div className="size-9 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] flex items-center justify-center">
            <Sliders className="size-4 text-[#16a34a]" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
              Prepress Tools Visibility &amp; Plan Locks
            </h2>
            <p className="text-[11px] text-[#52685d]">
              Hide any tool from users immediately, or switch whether it requires Pro / Business.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {PREPRESS_TOOLS.map((tool) => {
            const cfg = settings.tools[tool.slug as ToolSlug] || {
              visible: true,
              proOnly: false,
            };
            return (
              <div
                key={tool.slug}
                className={`rounded-xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                  cfg.visible
                    ? "bg-[#f7faf5] border-[#dce7d8]"
                    : "bg-[#f8fafc] border-[#e2e8f0] opacity-70"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#1d352a] truncate">{tool.shortTitle}</div>
                  <div className="font-measure text-[10px] text-[#52685d]">/tools/{tool.slug}</div>
                </div>
                <div className="flex items-center gap-4 shrink-0 text-[11px]">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-[#3d5448] cursor-pointer">
                    {cfg.visible ? (
                      <Eye className="size-3.5 text-[#16a34a]" />
                    ) : (
                      <EyeOff className="size-3.5 text-[#94a3b8]" />
                    )}
                    <span>Visible</span>
                    <Switch
                      size="sm"
                      checked={cfg.visible}
                      onCheckedChange={(v) =>
                        setSettings((s) => ({
                          ...s,
                          tools: { ...s.tools, [tool.slug]: { ...cfg, visible: v } },
                        }))
                      }
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 font-semibold text-[#9a3412] cursor-pointer">
                    <Lock className="size-3.5 text-[#ea580c]" />
                    <span>Pro Lock</span>
                    <Switch
                      size="sm"
                      checked={cfg.proOnly}
                      onCheckedChange={(v) =>
                        setSettings((s) => ({
                          ...s,
                          tools: { ...s.tools, [tool.slug]: { ...cfg, proOnly: v } },
                        }))
                      }
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
