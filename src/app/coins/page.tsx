"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Sparkles } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { GoldCoin3D } from "@/components/brand-assets";
import { usePrepress } from "@/context/prepress-context";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { getBrowserTimeZone, getDeviceFingerprint, getDeviceSignalSummary } from "@/lib/device-fingerprint";
import { PLAN_SPECS } from "@/lib/plans";

interface LedgerEntry {
  id: number;
  delta: number;
  balance_after: number;
  reason: string;
  tool_slug: string | null;
  description: string | null;
  created_at: string;
}

export default function CoinLedgerPage() {
  const { usage, hydrated, siteSettings, redeemGreenCoins, refreshServerUsage } = usePrepress();
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [totals, setTotals] = useState({ earned: 0, spent: 0 });
  const [loading, setLoading] = useState(true);
  const [redeeming, setRedeeming] = useState(false);
  const redeemCost = siteSettings.coins.redeemCost;

  const loadLedger = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const tz = getBrowserTimeZone();
      const deviceHash = await getDeviceFingerprint();
      const deviceSignal = getDeviceSignalSummary();
      const res = await fetch("/api/coins/ledger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceHash, deviceSignal, timezone: tz }),
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setEntries(data.entries || []);
        setTotals(data.totals || { earned: 0, spent: 0 });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  const handleRedeem = async () => {
    setRedeeming(true);
    try {
      const ok = await redeemGreenCoins();
      if (ok) {
        await refreshServerUsage();
        await loadLedger(true);
      }
    } finally {
      setRedeeming(false);
    }
  };

  const formatLocal = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const canRedeem =
    usage.greenCoins >= redeemCost && usage.serverRemaining < usage.dailyFreeLimit;

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1 max-w-[1120px] w-full mx-auto px-5 sm:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#16a34a]">
              REWARDS &amp; USAGE LEDGER
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#1d352a]">
              Green Coins Ledger
            </h1>
            <p className="text-sm text-[#52685d] max-w-2xl">
              Every verified document or photo earns Green Coins automatically. Starter accounts earn +{siteSettings.coins.freePerCheck} coins per check, Pro and Business accounts earn +{siteSettings.coins.paidPerCheck} coins per check, and {redeemCost} coins redeem for 1 additional check across all tiers.
            </p>
          </div>
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold px-5 py-2.5"
          >
            <Sparkles className="size-3.5" />
            Open Studio
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="md:col-span-2 rounded-2xl bg-white border border-[#cde5d0] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs overflow-hidden">
            <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
              <GoldCoin3D size={48} />
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#52685d]">
                  Current Balance
                </div>
                <div className="font-measure text-3xl sm:text-4xl font-extrabold text-[#15803d] leading-tight">
                  {!hydrated || loading ? <Shimmer className="h-9 w-16" /> : usage.greenCoins}
                </div>
                <div className="text-xs text-[#52685d] mt-0.5">
                  {PLAN_SPECS[usage.planTier].name} tier · +{usage.coinsPerCheck} coins per check
                </div>
              </div>
            </div>
            <Button
              disabled={!canRedeem || redeeming || !hydrated}
              onClick={() => void handleRedeem()}
              className="w-full sm:w-auto rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white font-bold px-5 shrink-0"
            >
              {redeeming ? "Redeeming..." : `Redeem ${redeemCost} for +1 Check`}
            </Button>
          </div>

          <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 shadow-2xs">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#52685d]">
              Checks Remaining
            </div>
            <div className="font-measure text-3xl font-extrabold text-[#1d352a] mt-1">
              {!hydrated || loading ? <Shimmer className="h-8 w-14" /> : usage.serverRemaining}
            </div>
            <div className="text-xs text-[#52685d] mt-1">
              Allowance: {usage.dailyFreeLimit} per {usage.period}
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 shadow-2xs">
            <div className="text-xs font-semibold uppercase tracking-wide text-[#52685d]">
              Lifetime Activity
            </div>
            <div className="mt-2 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-[#52685d]">Total earned</span>
                <span className="font-measure font-bold text-[#15803d]">+{totals.earned}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#52685d]">Total redeemed</span>
                <span className="font-measure font-bold text-[#9a3412]">-{totals.spent}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs">
          <div className="px-5 sm:px-6 py-4 border-b border-[#edf3eb] flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-extrabold text-[#1d352a]">
              Transaction History
            </h2>
            <span className="text-xs text-[#52685d]">
              Timestamps in your local timezone
            </span>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <Shimmer key={i} className="h-10 w-full rounded-xl" />
              ))}
            </div>
          ) : entries.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <CheckCircle2 className="size-8 text-[#16a34a] mx-auto" />
              <div className="font-display text-base font-bold text-[#1d352a]">
                No transactions yet
              </div>
              <p className="text-xs text-[#52685d] max-w-md mx-auto">
                Verify your first PDF, Word document, or photo in Studio to start earning Green Coins.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#edf3eb] bg-[#fafcf8] text-[#52685d]">
                    <th className="py-3 px-6 font-semibold">Activity</th>
                    <th className="py-3 px-4 font-semibold">Tool</th>
                    <th className="py-3 px-4 font-semibold">Date &amp; Time</th>
                    <th className="py-3 px-4 font-semibold text-right">Change</th>
                    <th className="py-3 px-6 font-semibold text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f6ef]">
                  {entries.map((row) => {
                    const isCredit = row.delta > 0;
                    return (
                      <tr key={row.id} className="hover:bg-[#fafcf8]">
                        <td className="py-3.5 px-6 font-semibold text-[#1d352a]">
                          <span className="inline-flex items-center gap-2">
                            {isCredit ? (
                              <ArrowDownLeft className="size-3.5 text-[#16a34a]" />
                            ) : (
                              <ArrowUpRight className="size-3.5 text-[#ea580c]" />
                            )}
                            {row.description || row.reason}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-measure text-[#52685d] capitalize">
                          {row.tool_slug || "studio"}
                        </td>
                        <td className="py-3.5 px-4 text-[#52685d]">{formatLocal(row.created_at)}</td>
                        <td
                          className={`py-3.5 px-4 text-right font-measure font-bold ${
                            isCredit ? "text-[#15803d]" : "text-[#c2410c]"
                          }`}
                        >
                          {isCredit ? `+${row.delta}` : row.delta}
                        </td>
                        <td className="py-3.5 px-6 text-right font-measure font-bold text-[#1d352a]">
                          {row.balance_after}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
