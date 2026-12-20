"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CreditCard,
  FileCheck2,
  PlayCircle,
  ShieldCheck,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { GoldCoin3D } from "./brand-assets";
import {
  canRefillCredits,
  GREEN_COIN_UNLOCK_COST,
  PlanTier,
  UsageState,
} from "@/lib/usage-store";

interface UnlockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  usage: UsageState;
  onRedeemCoins: () => void;
  onCompleteAdReward: () => void;
  onOpenPricing: () => void;
}

export function UnlockCreditDialog({
  open,
  onOpenChange,
  usage,
  onRedeemCoins,
  onCompleteAdReward,
  onOpenPricing,
}: UnlockDialogProps) {
  const [adPlaying, setAdPlaying] = useState(false);
  const [adSecondsLeft, setAdSecondsLeft] = useState(5);

  useEffect(() => {
    if (!adPlaying) return;
    if (adSecondsLeft <= 0) {
      const t = setTimeout(() => {
        setAdPlaying(false);
        setAdSecondsLeft(5);
        onCompleteAdReward();
        onOpenChange(false);
      }, 280);
      return () => clearTimeout(t);
    }
    const timer = setTimeout(() => setAdSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [adPlaying, adSecondsLeft, onCompleteAdReward, onOpenChange]);

  const refill = canRefillCredits(usage);
  const canSpendCoins = refill.allowed && usage.greenCoins >= GREEN_COIN_UNLOCK_COST;
  const canWatchAd = refill.allowed;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setAdPlaying(false);
          setAdSecondsLeft(5);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-lg rounded-2xl p-6 bg-white border border-[#dce7d8]">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="font-display text-lg font-bold text-[#1d352a]">
              Preflight run credits
            </DialogTitle>
            {usage.planTier === "free" && (
              <span className="font-measure text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
                {refill.remaining}/{refill.limit} runs
              </span>
            )}
          </div>
          <DialogDescription className="text-xs text-[#52685d]">
            Starter accounts hold up to {refill.limit} runs ({refill.limit}/{refill.limit}). Once exhausted to 0/{refill.limit}, refill up to {refill.limit}/{refill.limit} with Green Coins or a brief sponsor spot.
          </DialogDescription>
        </DialogHeader>

        {!refill.allowed && !adPlaying && (
          <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-3.5 py-2.5 text-xs font-medium text-[#52685d]">
            {refill.reason}
          </div>
        )}

        {adPlaying ? (
          <div className="my-3 rounded-xl bg-[#f7faf5] border border-[#cde5d0] p-6 text-[#1d352a] text-center space-y-4">
            <div className="font-measure text-[11px] font-semibold text-[#ea580c]">
              Sponsor Rewarded Slot (AdSense Ready)
            </div>
            <div className="space-y-1">
              <p className="font-display text-base font-bold">
                Keeping browser-private preflight free for students
              </p>
              <p className="text-xs text-[#52685d]">
                Your run unlocks in {adSecondsLeft}s...
              </p>
            </div>
            <Progress value={((5 - adSecondsLeft) / 5) * 100} className="h-2 bg-[#dcfce7]" />
          </div>
        ) : (
          <div className="grid gap-3 my-2">
            <div className="rounded-xl border border-[#cde6d4] bg-[#f4fbf6] p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <GoldCoin3D size={30} />
                <div>
                  <div className="text-sm font-bold text-[#1d352a]">
                    Redeem {GREEN_COIN_UNLOCK_COST} Green Coins
                  </div>
                  <p className="text-xs text-[#52685d]">
                    Balance: <strong className="font-measure text-[#15803d]">{usage.greenCoins}</strong> coins.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                disabled={!canSpendCoins}
                onClick={() => {
                  onRedeemCoins();
                  if (refill.remaining + 1 >= refill.limit) {
                    onOpenChange(false);
                  }
                }}
                className="rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white shrink-0 pressable"
              >
                Use {GREEN_COIN_UNLOCK_COST}
              </Button>
            </div>

            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <PlayCircle className="size-5 text-[#ea580c] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#1d352a]">
                    Watch 5-second sponsor spot
                  </div>
                  <p className="text-xs text-[#52685d]">
                    Add +1 run (up to {refill.limit}/{refill.limit}) with Auto-Fix export free.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                disabled={!canWatchAd}
                onClick={() => {
                  setAdSecondsLeft(5);
                  setAdPlaying(true);
                }}
                className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white shrink-0 pressable"
              >
                Watch (5s)
              </Button>
            </div>

            <div className="rounded-xl border border-[#dce7d8] bg-white p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CreditCard className="size-5 text-[#16a34a] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#1d352a]">
                    Upgrade to Pro or Business
                  </div>
                  <p className="text-xs text-[#52685d]">
                    Unlimited PDF, Word, and Photo Lab exports with zero ads.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onOpenPricing();
                }}
                className="rounded-full border-[#dce7d8] text-[#1d352a] shrink-0 pressable"
              >
                View plans
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface EcoWalletDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  usage: UsageState;
  onRedeemCoins: () => void;
}

export function EcoWalletDialog({
  open,
  onOpenChange,
  usage,
  onRedeemCoins,
}: EcoWalletDialogProps) {
  const refill = canRefillCredits(usage);
  const canSpend = refill.allowed && usage.greenCoins >= GREEN_COIN_UNLOCK_COST;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl p-6 bg-white border border-[#dce7d8]">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="font-display text-lg font-bold text-[#1d352a]">
              Green Coins Wallet
            </DialogTitle>
            {usage.planTier === "free" && (
              <span className="font-measure text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
                {refill.remaining}/{refill.limit} runs
              </span>
            )}
          </div>
          <DialogDescription className="text-xs text-[#52685d]">
            Earn +3 Green Coins per file check. When your runs reach 0/{refill.limit}, redeem {GREEN_COIN_UNLOCK_COST} coins per run to refill up to {refill.limit}/{refill.limit}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 my-2">
          <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <GoldCoin3D size={40} />
              <div>
                <div className="text-xs text-[#52685d] font-semibold">Available balance</div>
                <div className="font-measure text-3xl font-bold text-[#15803d] leading-tight">
                  {usage.greenCoins}
                </div>
              </div>
            </div>
            <Button
              size="sm"
              disabled={!canSpend}
              onClick={onRedeemCoins}
              className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-semibold px-4 pressable"
            >
              Redeem {GREEN_COIN_UNLOCK_COST} for +1
            </Button>
          </div>

          {!refill.allowed && (
            <p className="text-[11px] text-[#52685d] bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2">
              {refill.reason}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#dce7d8] bg-white p-3.5">
              <div className="text-xs font-semibold text-[#52685d]">Checks run</div>
              <div className="font-measure text-2xl font-bold text-[#1d352a] mt-1">
                {usage.totalChecksLifetime}
              </div>
            </div>
            <div className="rounded-xl border border-[#dce7d8] bg-white p-3.5">
              <div className="text-xs font-semibold text-[#16a34a] flex items-center gap-1">
                <FileCheck2 className="size-3.5" />
                <span>Misprints avoided</span>
              </div>
              <div className="font-measure text-2xl font-bold text-[#1d352a] mt-1">
                {usage.totalSheetsSaved} <span className="text-xs font-sans font-normal text-[#52685d]">sheets</span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface PricingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentTier: PlanTier;
  onSelectTierPreview: (tier: PlanTier) => void;
}

export function PricingDialog({
  open,
  onOpenChange,
  currentTier,
  onSelectTierPreview,
}: PricingDialogProps) {
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const handleCheckout = async (plan: "student" | "printshop") => {
    setLoadingPlan(plan);
    setCheckoutNotice(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (data.mode === "live" && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      onSelectTierPreview(plan);
      setCheckoutNotice(
        data.message || "Preview plan activated locally for this session."
      );
    } catch {
      setCheckoutNotice("Could not reach checkout endpoint. Please try again.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl rounded-2xl p-6 bg-white border border-[#dce7d8] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold text-[#1d352a]">
            Upgrade Plans
          </DialogTitle>
          <DialogDescription className="text-xs text-[#52685d]">
            Every tier keeps your files 100% inside your browser with zero server uploads.
          </DialogDescription>
        </DialogHeader>

        {checkoutNotice && (
          <div className="rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] px-3.5 py-2.5 text-xs text-[#166534] flex items-center gap-2">
            <ShieldCheck className="size-4 text-[#16a34a] shrink-0" />
            <span>{checkoutNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
          <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs font-semibold text-[#64748b]">Starter</div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-display text-3xl font-extrabold text-[#1d352a]">$0</span>
                <span className="text-xs text-[#64748b]">forever</span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-[#334155]">
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> 3 daily runs
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> 3D Book, 3D Desk & 1:1 Ruler
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> Green Coins & Ad unlocks
                </li>
              </ul>
            </div>
            <Button
              variant="outline"
              disabled={currentTier === "free"}
              onClick={() => onSelectTierPreview("free")}
              className="w-full rounded-full"
            >
              {currentTier === "free" ? "Current plan" : "Switch to Starter"}
            </Button>
          </div>

          <div className="rounded-xl border-2 border-[#cbd5e1] bg-white p-5 flex flex-col justify-between gap-6 shadow-sm">
            <div>
              <div className="text-xs font-bold text-[#1d352a]">Pro</div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-display text-3xl font-extrabold text-[#1d352a]">$3.75</span>
                <span className="text-xs text-[#64748b]">/ mo</span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-[#334155]">
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> Unlimited PDF, DOCX & Photos
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> 8-Up Passport Sheet export
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> Ad-free studio
                </li>
              </ul>
            </div>
            <Button
              disabled={loadingPlan === "student" || currentTier === "student"}
              onClick={() => handleCheckout("student")}
              className="w-full rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-semibold pressable"
            >
              {currentTier === "student" ? "Active plan" : "Upgrade to Pro"}
            </Button>
          </div>

          <div className="rounded-xl border border-[#e2e8f0] bg-white p-5 flex flex-col justify-between gap-6">
            <div>
              <div className="text-xs font-bold text-[#1d352a]">Business</div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-display text-3xl font-extrabold text-[#1d352a]">$14.25</span>
                <span className="text-xs text-[#64748b]">/ mo</span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-[#334155]">
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> Commercial bleed & crop marks
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> Saved USD/INR/EUR/GBP rates
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#475569] shrink-0" /> Counter mode & invoices
                </li>
              </ul>
            </div>
            <Button
              variant="outline"
              disabled={loadingPlan === "printshop" || currentTier === "printshop"}
              onClick={() => handleCheckout("printshop")}
              className="w-full rounded-full border-[#cbd5e1] bg-[#f8fafc] hover:bg-[#ea580c] hover:text-white hover:border-[#ea580c] text-[#1d352a] font-semibold pressable"
            >
              {currentTier === "printshop" ? "Active plan" : "Upgrade to Business"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
