"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  CreditCard,
  Lock,
  Sparkles,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { GoldCoin3D } from "./brand-assets";
import {
  canRefillCredits,
  PlanTier,
  UsageState,
} from "@/lib/usage-store";
import { PLAN_SPECS } from "@/lib/plans";
import { usePrepress } from "@/context/prepress-context";

function fmtUnitPrice(amount: number, currency: "INR" | "USD") {
  const sym = currency === "INR" ? "₹" : "$";
  return `${sym}${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

interface UnlockDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  usage: UsageState;
  onRedeemCoins: () => Promise<void> | void;
  onOpenPricing: () => void;
}

export function UnlockCreditDialog({
  open,
  onOpenChange,
  usage,
  onRedeemCoins,
  onOpenPricing,
}: UnlockDialogProps) {
  const { siteSettings } = usePrepress();
  const [redeeming, setRedeeming] = useState(false);
  const redeemCost = siteSettings.coins.redeemCost;
  const refill = canRefillCredits(usage);
  const canSpendCoins = refill.allowed && usage.greenCoins >= redeemCost;
  const periodLabel = usage.period === "month" ? "this month" : "today";
  const proDisplay = fmtUnitPrice(
    usage.pricingCurrency === "INR" ? siteSettings.pricing.proPriceInr : siteSettings.pricing.proPriceUsd,
    usage.pricingCurrency
  );
  const bizDisplay = fmtUnitPrice(
    usage.pricingCurrency === "INR"
      ? siteSettings.pricing.businessPriceInr
      : siteSettings.pricing.businessPriceUsd,
    usage.pricingCurrency
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg rounded-2xl p-6 bg-white border border-[#dce7d8]">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="font-display text-lg font-bold text-[#1d352a]">
              Preflight Check Balance
            </DialogTitle>
            <span className="font-measure text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
              {refill.remaining} left {periodLabel}
            </span>
          </div>
          <DialogDescription className="text-xs text-[#52685d] leading-relaxed">
            Your current plan ({PLAN_SPECS[usage.planTier].name}) includes {refill.limit} checks per {usage.period}. Earn +{usage.coinsPerCheck} Green Coins on every check and redeem {redeemCost} Green Coins anytime for an extra check.
          </DialogDescription>
        </DialogHeader>

        {!refill.allowed && (
          <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-3.5 py-2.5 text-xs font-medium text-[#52685d]">
            {refill.reason}
          </div>
        )}

        <div className="grid gap-3 my-2">
          <div className="rounded-xl border border-[#cde6d4] bg-[#f4fbf6] p-4 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <GoldCoin3D size={30} />
              <div>
                <div className="text-sm font-bold text-[#1d352a]">
                  Redeem {redeemCost} Green Coins for +1 Check
                </div>
                <p className="text-xs text-[#52685d]">
                  Current balance: <strong className="font-measure text-[#15803d]">{usage.greenCoins}</strong> coins.{" "}
                  <Link
                    href="/coins"
                    onClick={() => onOpenChange(false)}
                    className="font-semibold text-[#16a34a] hover:underline"
                  >
                    Open Coin Ledger
                  </Link>
                </p>
              </div>
            </div>
            <Button
              size="sm"
              disabled={!canSpendCoins || redeeming}
              onClick={async () => {
                setRedeeming(true);
                try {
                  await onRedeemCoins();
                } finally {
                  setRedeeming(false);
                }
              }}
              className="rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white shrink-0 pressable"
            >
              {redeeming ? "Redeeming..." : `Redeem ${redeemCost}`}
            </Button>
          </div>

          <div className="rounded-xl border border-[#dce7d8] bg-white p-4 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CreditCard className="size-5 text-[#ea580c] shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-[#1d352a]">
                  Upgrade to Pro ({proDisplay}/mo) or Business ({bizDisplay}/mo)
                </div>
                <p className="text-xs text-[#52685d]">
                  {siteSettings.pricing.proMonthlyChecks.toLocaleString()} to {siteSettings.pricing.businessMonthlyChecks.toLocaleString()} monthly checks, zero advertisements, +{siteSettings.coins.paidPerCheck} coins per check, and all 8 commercial tools unlocked.
                </p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onOpenPricing();
              }}
              className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold shrink-0 pressable"
            >
              View Plans
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface EcoWalletDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  usage: UsageState;
  onRedeemCoins: () => Promise<void> | void;
}

export function EcoWalletDialog({
  open,
  onOpenChange,
  usage,
  onRedeemCoins,
}: EcoWalletDialogProps) {
  const { siteSettings } = usePrepress();
  const [redeeming, setRedeeming] = useState(false);
  const redeemCost = siteSettings.coins.redeemCost;
  const refill = canRefillCredits(usage);
  const canSpend = refill.allowed && usage.greenCoins >= redeemCost;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl p-6 bg-white border border-[#dce7d8]">
        <DialogHeader>
          <div className="flex items-center justify-between gap-2 pr-6">
            <DialogTitle className="font-display text-lg font-bold text-[#1d352a]">
              Green Coins Summary
            </DialogTitle>
            <span className="font-measure text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
              {refill.remaining} checks left
            </span>
          </div>
          <DialogDescription className="text-xs text-[#52685d] leading-relaxed">
            Earn +{usage.coinsPerCheck} Green Coins for every file verified. Redeem {redeemCost} coins for an additional preflight check anytime your balance is below limit.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 my-2">
          <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <GoldCoin3D size={40} />
              <div>
                <div className="text-xs text-[#52685d] font-semibold">Available Balance</div>
                <div className="font-measure text-3xl font-bold text-[#15803d] leading-tight">
                  {usage.greenCoins}
                </div>
              </div>
            </div>
            <Button
              size="sm"
              disabled={!canSpend || redeeming}
              onClick={async () => {
                setRedeeming(true);
                try {
                  await onRedeemCoins();
                } finally {
                  setRedeeming(false);
                }
              }}
              className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-semibold px-4 pressable"
            >
              {redeeming ? "Redeeming..." : `Redeem ${redeemCost}`}
            </Button>
          </div>

          {!refill.allowed && (
            <p className="text-[11px] text-[#52685d] bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2">
              {refill.reason}
            </p>
          )}

          <div className="pt-1 flex items-center justify-between gap-2">
            <span className="text-xs text-[#52685d]">
              Plan earn rate: <strong className="text-[#1d352a]">+{usage.coinsPerCheck} coins / check</strong>
            </span>
            <Link
              href="/coins"
              onClick={() => onOpenChange(false)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#ea580c] hover:underline"
            >
              View Full Coin Ledger →
            </Link>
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
  pricingCurrency: "INR" | "USD";
}

export function PricingDialog({
  open,
  onOpenChange,
  currentTier,
  pricingCurrency,
}: PricingDialogProps) {
  const { siteSettings } = usePrepress();
  const p = siteSettings.pricing;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl rounded-2xl p-6 bg-white border border-[#dce7d8]">
        <DialogHeader>
          <DialogTitle className="font-display text-xl font-extrabold text-[#1d352a] flex items-center gap-2">
            <Sparkles className="size-5 text-[#ea580c]" />
            Upgrade Your Prepress Workspace
          </DialogTitle>
          <DialogDescription className="text-xs text-[#52685d]">
            Unlock all 8 commercial prepress tools, remove all ads, and scale up to {p.businessMonthlyChecks.toLocaleString()} monthly checks.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-2">
          {(["pro", "business"] as const).map((tierId) => {
            const spec = PLAN_SPECS[tierId];
            const isActive = currentTier === tierId;
            const rawPrice =
              tierId === "pro"
                ? pricingCurrency === "INR"
                  ? p.proPriceInr
                  : p.proPriceUsd
                : pricingCurrency === "INR"
                  ? p.businessPriceInr
                  : p.businessPriceUsd;
            return (
              <div
                key={tierId}
                className="rounded-2xl border border-[#dce7d8] bg-[#f7faf5] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-extrabold text-[#1d352a]">
                      {spec.name}
                    </span>
                    <span className="font-measure text-lg font-extrabold text-[#ea580c]">
                      {fmtUnitPrice(rawPrice, pricingCurrency)}/mo
                    </span>
                  </div>
                  <p className="text-xs text-[#52685d] leading-relaxed">{spec.tagline}</p>
                  <ul className="space-y-1.5 text-xs text-[#3d5448]">
                    {spec.highlights.slice(0, 4).map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Check className="size-3.5 text-[#16a34a] shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link
                  href="/pricing"
                  onClick={() => onOpenChange(false)}
                  className={`inline-flex items-center justify-center w-full h-9 rounded-full text-xs font-bold transition-colors ${
                    isActive
                      ? "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                      : "bg-[#ea580c] hover:bg-[#f97316] text-white"
                  }`}
                >
                  {isActive ? "Current Plan" : `Choose ${spec.name}`}
                </Link>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-[#52685d]">
          <Lock className="size-3 text-[#16a34a]" />
          <span>Save {p.annualDiscountPercent}% on annual billing. Files stay 100% browser-local on every tier.</span>
        </div>
      </DialogContent>
    </Dialog>
  );
}
