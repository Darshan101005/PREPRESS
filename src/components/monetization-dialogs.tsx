"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  CreditCard,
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
import {
  CarbonEmission3D,
  Droplet3D,
  GoldCoin3D,
  SaveTrees3D,
} from "./brand-assets";
import {
  formatTreesSaved,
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

  const canSpendCoins = usage.greenCoins >= GREEN_COIN_UNLOCK_COST;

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
      <DialogContent className="sm:max-w-lg rounded-2xl p-6 bg-white border border-[#dde3d7]">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-bold text-[#0f1f18]">
            Unlock another preflight run
          </DialogTitle>
          <DialogDescription className="text-xs text-[#4e5d55]">
            Starter accounts receive 3 fresh runs daily. Continue using Green Coins, a brief sponsor spot, or an unlimited plan.
          </DialogDescription>
        </DialogHeader>

        {adPlaying ? (
          <div className="my-3 rounded-xl bg-gradient-to-br from-[#ecfdf3] via-white to-[#fff5eb] border border-[#cde5d0] p-6 text-[#1d352a] text-center space-y-4">
            <div className="font-measure text-[11px] font-semibold text-[#ea580c]">
              Sponsor Rewarded Slot (AdSense Ready)
            </div>
            <div className="space-y-1">
              <p className="font-display text-base font-bold">
                Keeping local browser preflight free for students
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
                    Balance: <strong className="font-measure text-[#15803d]">{usage.greenCoins}</strong> coins earned from paper saved.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                disabled={!canSpendCoins}
                onClick={() => {
                  onRedeemCoins();
                  onOpenChange(false);
                }}
                className="bg-[#16a34a] hover:bg-[#15803d] text-white shrink-0 pressable"
              >
                Use {GREEN_COIN_UNLOCK_COST}
              </Button>
            </div>

            <div className="rounded-xl border border-[#fdba74] bg-[#fff7f0] p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <PlayCircle className="size-5 text-[#ea580c] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#1d352a]">
                    Watch 5-second sponsor spot
                  </div>
                  <p className="text-xs text-[#52685d]">
                    Unlock +1 full check and Auto-Fix download free without subscribing.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setAdSecondsLeft(5);
                  setAdPlaying(true);
                }}
                className="border-[#fb923c] text-[#c2410c] hover:bg-[#ffedd5] shrink-0 pressable"
              >
                Watch (5s)
              </Button>
            </div>

            <div className="rounded-xl border border-[#dce7d8] bg-white p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <CreditCard className="size-5 text-[#16a34a] shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-bold text-[#1d352a]">
                    Go unlimited with Dodo Payments
                  </div>
                  <p className="text-xs text-[#52685d]">
                    Unlimited PDF, DOCX, and Photo Lab exports with zero ads.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onOpenPricing();
                }}
                className="bg-[#16a34a] hover:bg-[#15803d] text-white shrink-0 pressable"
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
  const canSpend = usage.greenCoins >= GREEN_COIN_UNLOCK_COST;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl p-6 bg-white border border-[#dde3d7]">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-bold text-[#0f1f18]">
            Green Coins & Paper Saved Ledger
          </DialogTitle>
          <DialogDescription className="text-xs text-[#4e5d55]">
            Every caught misprint preserves physical paper, ink, and water. Redeem 30 coins for an extra run.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 my-2">
          <div className="rounded-xl bg-white border border-[#dce7d8] text-[#1d352a] p-4 col-span-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <GoldCoin3D size={38} />
              <div>
                <div className="text-xs text-[#52685d] font-semibold">Available balance</div>
                <div className="font-measure text-3xl font-bold text-[#15803d] mt-0.5 flex items-baseline gap-2">
                  <span>{usage.greenCoins}</span>
                  <span className="text-xs font-sans font-semibold text-[#52685d]">
                    Green Coins
                  </span>
                </div>
              </div>
            </div>
            <Button
              size="sm"
              disabled={!canSpend}
              onClick={onRedeemCoins}
              className="bg-[#16a34a] hover:bg-[#15803d] text-white font-bold pressable"
            >
              Redeem 30 for +1 run
            </Button>
          </div>

          <div className="rounded-xl border border-[#dce7d8] bg-white p-3.5 flex items-center gap-3">
            <div className="w-12 h-12 flex items-center justify-center shrink-0">
              <SaveTrees3D size={44} />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#15803d]">Trees preserved</div>
              <div className="font-measure text-xl font-bold text-[#1d352a]">
                {formatTreesSaved(usage.totalSheetsSaved)}
              </div>
              <div className="text-[11px] text-[#526058]">
                {usage.totalSheetsSaved} misprint sheets avoided
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#dce7d8] bg-white p-3.5 flex items-center gap-3">
            <div className="w-12 h-12 flex items-center justify-center shrink-0">
              <CarbonEmission3D size={44} />
            </div>
            <div>
              <div className="text-xs font-semibold text-[#ea580c]">CO2 avoided</div>
              <div className="font-measure text-xl font-bold text-[#1d352a]">
                {usage.totalCo2SavedGrams} g
              </div>
              <div className="text-[11px] text-[#526058]">4.6 g CO2 per sheet</div>
            </div>
          </div>

          <div className="rounded-xl border border-[#dce7d8] bg-white p-3.5 col-span-2 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 flex items-center justify-center shrink-0">
                <Droplet3D size={34} />
              </div>
              <div>
                <div className="text-sm font-bold text-[#1d352a]">
                  {usage.totalWaterSavedLiters} L pulp water saved
                </div>
                <div className="text-xs text-[#526058]">
                  Across {usage.totalChecksLifetime} browser-private preflight check(s)
                </div>
              </div>
            </div>
            <GoldCoin3D size={24} />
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
        data.message ||
          "Preview subscription activated locally. Add DODO_PAYMENTS_API_KEY in .env to enable live Dodo Payments checkout."
      );
    } catch {
      setCheckoutNotice("Could not reach checkout endpoint. Please try again.");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl rounded-2xl p-6 bg-white border border-[#dde3d7] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-bold text-[#0f1f18]">
            Subscriptions & Print Shop Licensing
          </DialogTitle>
          <DialogDescription className="text-xs text-[#4e5d55]">
            Checkout powered by Dodo Payments. Every tier processes documents 100% locally in your browser.
          </DialogDescription>
        </DialogHeader>

        {checkoutNotice && (
          <div className="rounded-lg bg-[#e9f5ec] border border-[#b7dfc3] px-3.5 py-2.5 text-xs text-[#14532d] flex items-center gap-2">
            <ShieldCheck className="size-4 text-[#15803d] shrink-0" />
            <span>{checkoutNotice}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-2">
          <div className="rounded-xl border border-[#dde3d7] bg-[#fbfcf8] p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="text-xs font-semibold text-[#4e5d55]">Starter</div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-display text-3xl font-extrabold text-[#0f1f18]">$0</span>
                <span className="text-xs text-[#526058]">forever</span>
              </div>
              <p className="text-xs text-[#4e5d55] mt-1.5">
                Everyday home, college, and resume checks.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-[#28362e]">
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#15803d] shrink-0" />
                  3 daily preflight and Auto-Fix runs
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#15803d] shrink-0" />
                  1:1 Card Scale, 3D Desk & Camera view
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#15803d] shrink-0" />
                  Unlock more via Green Coins or 5s ad
                </li>
              </ul>
            </div>
            <Button
              variant="outline"
              disabled={currentTier === "free"}
              onClick={() => onSelectTierPreview("free")}
              className="w-full"
            >
              {currentTier === "free" ? "Current plan" : "Switch to Starter"}
            </Button>
          </div>

          <div className="rounded-xl border-2 border-[#16a34a] bg-[#f4fbf6] p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#15803d]">Student & Creator</span>
                <span className="text-[10px] font-semibold bg-[#ffedd5] text-[#9a3412] px-2 py-0.5 rounded">
                  Recommended
                </span>
              </div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-display text-3xl font-extrabold text-[#0f1f18]">$4.99</span>
                <span className="text-xs text-[#526058]">/ month</span>
              </div>
              <p className="text-xs text-[#4e5d55] mt-1.5">
                Built for theses, portfolios, and photo album prints.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-[#28362e]">
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#15803d] shrink-0" />
                  Unlimited PDF, DOCX & Photo checks
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#15803d] shrink-0" />
                  Spiral, Soft & Thesis Hardbind Auto-Fix
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#15803d] shrink-0" />
                  Multi-copy 300 DPI 4×6 passport sheets
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#15803d] shrink-0" />
                  Ad-free workspace
                </li>
              </ul>
            </div>
            <Button
              disabled={loadingPlan === "student" || currentTier === "student"}
              onClick={() => handleCheckout("student")}
              className="w-full bg-[#16a34a] hover:bg-[#15803d] text-white font-semibold pressable"
            >
              {currentTier === "student"
                ? "Active plan"
                : loadingPlan === "student"
                  ? "Opening checkout..."
                  : "Subscribe via Dodo"}
            </Button>
          </div>

          <div className="rounded-xl border border-[#dde3d7] bg-[#fbfcf8] p-5 flex flex-col justify-between gap-5">
            <div>
              <div className="text-xs font-bold text-[#c2410c]">Print Shop & Lab Pro</div>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-display text-3xl font-extrabold text-[#0f1f18]">$19</span>
                <span className="text-xs text-[#526058]">/ month</span>
              </div>
              <p className="text-xs text-[#4e5d55] mt-1.5">
                For copy centers, xerox counters, and photo labs.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-[#28362e]">
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#ea580c] shrink-0" />
                  Everything in Student & Creator
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#ea580c] shrink-0" />
                  Commercial 6 mm bleed & trim marks
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#ea580c] shrink-0" />
                  Duplex mirrored gutter imposition
                </li>
                <li className="flex items-center gap-2">
                  <Check className="size-3.5 text-[#ea580c] shrink-0" />
                  Counter desk multi-machine profiles
                </li>
              </ul>
            </div>
            <Button
              disabled={loadingPlan === "printshop" || currentTier === "printshop"}
              onClick={() => handleCheckout("printshop")}
              className="w-full bg-[#ea580c] hover:bg-[#c2410c] text-white font-semibold pressable"
            >
              {currentTier === "printshop"
                ? "Active plan"
                : loadingPlan === "printshop"
                  ? "Opening checkout..."
                  : "Upgrade shop via Dodo"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
