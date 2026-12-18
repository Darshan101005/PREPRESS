"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CreditCard,
  Lock,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { usePrepress } from "@/context/prepress-context";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { GoldCoin3D, PrepressLogo } from "@/components/brand-assets";
import { MetallicCard } from "@/components/metallic-card";
import { Button } from "@/components/ui/button";

const COMPARISON_ROWS = [
  { feature: "100% Browser-local document privacy", free: true, student: true, shop: true },
  { feature: "Daily preflight & Auto-Fix quota", free: "3 / day", student: "Unlimited", shop: "Unlimited" },
  { feature: "3D Bound Book & WebGL 3D Desk", free: true, student: true, shop: true },
  { feature: "1:1 Credit Card Scale & Camera Overlay", free: true, student: true, shop: true },
  { feature: "9 Printer Profiles + Custom mm Margins", free: true, student: true, shop: true },
  { feature: "Spiral, Soft, Hardbind & Booklet Auto-Fix", free: true, student: true, shop: true },
  { feature: "Automatic blank-page detection & removal", free: true, student: true, shop: true },
  { feature: "8-Up 300 DPI 4×6 Passport Photo Sheets", free: false, student: true, shop: true },
  { feature: "Commercial 6 mm Bleed & Hairline Crop Marks", free: false, student: false, shop: true },
  { feature: "Ad-free studio workspace", free: false, student: true, shop: true },
  { feature: "Green Coins multiplier", free: "1x", student: "2x", shop: "3x" },
  { feature: "Print Shop Counter Instruction Cards", free: true, student: true, shop: "Multi-seat" },
];

export default function PricingPage() {
  const { usage, setPlanTierPreview, openEcoModal, openUnlockModal, showToast } = usePrepress();
  const [annual, setAnnual] = useState(true);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<string | null>(null);

  const handleDodoCheckout = async (plan: "student" | "printshop") => {
    setLoadingPlan(plan);
    setCheckoutBanner(null);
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
      setPlanTierPreview(plan);
      setCheckoutBanner(
        data.message ||
          "Preview subscription activated locally. Add DODO_PAYMENTS_API_KEY in .env to enable live Dodo Payments hosted checkout."
      );
    } catch {
      showToast("Could not connect to checkout route.");
    } finally {
      setLoadingPlan(null);
    }
  };

  const studentPrice = annual ? "$3.75" : "$4.99";
  const shopPrice = annual ? "$14.25" : "$19";

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1">
        {/* Hero Band */}
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-12 pb-10 sm:pt-16">
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-[-0.035em] leading-[1.04] text-[#1d352a]">
              Simple, transparent print-proof plans.
            </h1>
            <p className="text-base sm:text-lg text-[#52685d] max-w-2xl mx-auto leading-relaxed">
              Every tier processes documents 100% inside your browser. Upgrade via Dodo Payments or stay free forever using daily runs, Green Coins, and sponsor spots.
            </p>

            {/* Bright Light-Green Billing Cycle Toggle */}
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#cde5d0] p-1.5 shadow-xs mt-2">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                  !annual ? "bg-[#16a34a] text-white" : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
                  annual ? "bg-[#16a34a] text-white" : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                <span>Yearly</span>
                <span className="font-measure text-[11px] bg-[#ffedd5] text-[#c2410c] px-2 py-0.5 rounded-full font-bold">
                  -25%
                </span>
              </button>
            </div>
          </div>

          {checkoutBanner && (
            <div className="max-w-3xl mx-auto mt-6 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] px-4 py-3 text-xs sm:text-sm text-[#166534] flex items-center gap-2.5">
              <ShieldCheck className="size-4 text-[#16a34a] shrink-0" />
              <span>{checkoutBanner}</span>
            </div>
          )}
        </section>

        {/* 3 CLEAN LIGHT PAPER-GLASS PRICING CARDS (ZERO DARK SHADES!) */}
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 items-stretch">
            {/* CARD 1: BRIGHT PEARL WHITE — STARTER */}
            <MetallicCard variant="pearl" className="p-7 sm:p-8 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-measure text-xs font-semibold uppercase text-[#52685d] bg-[#eef4eb] px-2.5 py-1 rounded-md">
                    Starter Free
                  </span>
                  <PrepressLogo size={34} />
                </div>

                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">Starter</h2>
                  <p className="text-sm text-[#52685d] mt-1">
                    For everyday college assignments, resumes, and home inkjet checks.
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-5xl font-extrabold tracking-tight text-[#1d352a]">
                    $0
                  </span>
                  <span className="text-sm text-[#52685d]">/ forever</span>
                </div>

                <ul className="space-y-3 text-sm text-[#354c40] pt-3 border-t border-[#dce7d8]">
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0" />
                    3 fresh preflight & Auto-Fix runs daily
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0" />
                    3D Bound Book, WebGL 3D Desk & 1:1 Scale
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0" />
                    Earn Green Coins + unlock extra runs via ads
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0" />
                    All 9 printer profiles & custom mm margins
                  </li>
                </ul>
              </div>

              <Button
                size="lg"
                variant="outline"
                disabled={usage.planTier === "free"}
                onClick={() => setPlanTierPreview("free")}
                className="w-full h-12 rounded-xl border-[#cde0ca] bg-white hover:bg-[#ecfdf3] text-[#1d352a] font-bold pressable"
              >
                {usage.planTier === "free" ? "Current Active Tier" : "Switch to Starter"}
              </Button>
            </MetallicCard>

            {/* CARD 2: LUMINOUS LIGHT GREEN — STUDENT & CREATOR */}
            <MetallicCard
              variant="mint-glass"
              className="p-7 sm:p-8 flex flex-col justify-between gap-8 ring-2 ring-[#22c55e]/60"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-measure text-xs font-semibold uppercase text-[#15803d] bg-white/90 border border-[#bbf7d0] px-2.5 py-1 rounded-md">
                    Most Popular
                  </span>
                  <GoldCoin3D size={32} />
                </div>

                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">
                    Student & Creator
                  </h2>
                  <p className="text-sm text-[#4a6156] mt-1">
                    Unlimited theses, lab manuals, portfolios, and 300 DPI photo albums.
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-5xl font-extrabold tracking-tight text-[#15803d]">
                    {studentPrice}
                  </span>
                  <span className="text-sm text-[#52685d]">/ month</span>
                </div>

                <ul className="space-y-3 text-sm text-[#2a4536] pt-3 border-t border-[#bbf7d0]">
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0" />
                    Unlimited PDF, Word (.docx) & Photo runs
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0" />
                    8-Up 300 DPI 4×6 Passport Photo Sheet export
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0" />
                    Spiral, Soft-Bind & University Thesis Auto-Fix
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0" />
                    Zero sponsor ads + 2x Green Coins rewards
                  </li>
                </ul>
              </div>

              <Button
                size="lg"
                disabled={loadingPlan === "student" || usage.planTier === "student"}
                onClick={() => void handleDodoCheckout("student")}
                className="w-full h-12 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-bold gap-2 shadow-sm pressable"
              >
                <Sparkles className="size-4" />
                <span>
                  {usage.planTier === "student"
                    ? "Active Plan"
                    : loadingPlan === "student"
                      ? "Connecting Dodo Payments..."
                      : "Upgrade via Dodo Payments"}
                </span>
              </Button>
            </MetallicCard>

            {/* CARD 3: WARM SOFT ORANGE — PRINT SHOP & LAB PRO */}
            <MetallicCard
              variant="peach-glass"
              className="p-7 sm:p-8 flex flex-col justify-between gap-8"
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <span className="font-measure text-xs font-semibold uppercase text-[#c2410c] bg-white/90 border border-[#fed7aa] px-2.5 py-1 rounded-md">
                    Commercial Press
                  </span>
                  <GoldCoin3D size={32} />
                </div>

                <div>
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">
                    Print Shop & Lab Pro
                  </h2>
                  <p className="text-sm text-[#6b4228] mt-1">
                    Commercial press precision for copy centers, xerox counters, and photo labs.
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-5xl font-extrabold tracking-tight text-[#ea580c]">
                    {shopPrice}
                  </span>
                  <span className="text-sm text-[#6b4228]">/ month</span>
                </div>

                <ul className="space-y-3 text-sm text-[#4a3425] pt-3 border-t border-[#fed7aa]">
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#ea580c] shrink-0" />
                    Everything in Student & Creator
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#ea580c] shrink-0" />
                    Commercial 6 mm Bleed & Hairline Trim Marks
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#ea580c] shrink-0" />
                    Duplex odd/even mirrored spine imposition
                  </li>
                  <li className="flex items-center gap-2.5">
                    <Check className="size-4 text-[#ea580c] shrink-0" />
                    Multi-counter Print Shop Instruction Cards
                  </li>
                </ul>
              </div>

              <Button
                size="lg"
                disabled={loadingPlan === "printshop" || usage.planTier === "printshop"}
                onClick={() => void handleDodoCheckout("printshop")}
                className="w-full h-12 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] text-white font-bold gap-2 shadow-sm pressable"
              >
                <CreditCard className="size-4" />
                <span>
                  {usage.planTier === "printshop"
                    ? "Active Shop Plan"
                    : loadingPlan === "printshop"
                      ? "Connecting Dodo Payments..."
                      : "Upgrade Shop via Dodo"}
                </span>
              </Button>
            </MetallicCard>
          </div>

          {/* Alternative Free Access Strip (Gold 3D Coin + Rewarded Ad) */}
          <div className="mt-10 sheet-card rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <GoldCoin3D size={46} />
              <div className="space-y-1">
                <h3 className="font-display text-lg font-bold text-[#1d352a]">
                  Prefer not to pay? Unlock runs with Green Coins or a 5-second sponsor spot.
                </h3>
                <p className="text-sm text-[#52685d]">
                  Every preflight check awards Green Coins as you save paper and trees. Redeem 30 coins or watch a brief sponsor spot anytime.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button variant="outline" onClick={openEcoModal} className="rounded-xl font-semibold">
                My Coins ({usage.greenCoins})
              </Button>
              <Button
                onClick={openUnlockModal}
                className="rounded-xl bg-[#f97316] hover:bg-[#ea580c] text-white font-bold gap-1.5 pressable"
              >
                <PlayCircle className="size-4" />
                <span>Unlock Free Run</span>
              </Button>
            </div>
          </div>
        </section>

        {/* FULL FEATURE COMPARISON MATRIX */}
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-24">
          <div className="sheet-card rounded-2xl overflow-hidden">
            <div className="px-6 py-5 border-b border-[#dce7d8] bg-[#f7faf5] flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#1d352a]">
                Compare every studio capability
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803d]">
                <Lock className="size-3.5" />
                Zero server uploads across all plans
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#dce7d8] bg-[#f2f7ef] text-xs font-bold text-[#52685d]">
                    <th className="py-3.5 px-6">Capability</th>
                    <th className="py-3.5 px-4 text-center">Starter ($0)</th>
                    <th className="py-3.5 px-4 text-center text-[#15803d]">Student & Creator</th>
                    <th className="py-3.5 px-4 text-center text-[#c2410c]">Print Shop Pro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebf2e8]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-[#f9fcf7]">
                      <td className="py-3.5 px-6 font-medium text-[#1d352a]">{row.feature}</td>
                      {[row.free, row.student, row.shop].map((val, i) => (
                        <td key={i} className="py-3.5 px-4 text-center font-measure text-xs">
                          {val === true ? (
                            <Check className="size-4 text-[#16a34a] mx-auto" />
                          ) : val === false ? (
                            <span className="text-[#9cb09e]">-</span>
                          ) : (
                            <span className="font-semibold text-[#1d352a]">{val}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="px-6 py-5 border-t border-[#dce7d8] bg-[#f7faf5] flex flex-wrap items-center justify-between gap-4">
              <span className="text-xs text-[#52685d]">
                Ready to verify your next PDF, Word doc, or Photo?
              </span>
              <Link
                href="/studio"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#16a34a] hover:text-[#15803d] transition-colors"
              >
                <span>Open Preflight Studio</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
