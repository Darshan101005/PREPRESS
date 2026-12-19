"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Lock,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import { usePrepress } from "@/context/prepress-context";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { GoldCoin3D } from "@/components/brand-assets";
import { Button } from "@/components/ui/button";

const COMPARISON_ROWS = [
  { feature: "100% Browser-local document privacy", free: true, pro: true, business: true },
  { feature: "Daily preflight & Auto-Fix quota", free: "3 / day", pro: "Unlimited", business: "Unlimited" },
  { feature: "5 Studio Views (2D, 3D Book, 3D Desk, 1:1, Camera)", free: true, pro: true, business: true },
  { feature: "9 Printer Profiles + Custom mm Margins", free: true, pro: true, business: true },
  { feature: "Paper Stock gsm (70–260 gsm) & Spine Thickness", free: true, pro: true, business: true },
  { feature: "Spiral, Soft, Hardbind & Booklet Auto-Fix", free: true, pro: true, business: true },
  { feature: "Automatic blank-page detection & removal", free: true, pro: true, business: true },
  { feature: "Dedicated Photo Lab Crop Pan & Color Studio", free: true, pro: true, business: true },
  { feature: "8-Up 300 DPI 4×6 Passport Photo Sheets", free: false, pro: true, business: true },
  { feature: "Commercial 6 mm Bleed & Hairline Crop Marks", free: false, pro: false, business: true },
  { feature: "Ad-free studio workspace", free: false, pro: true, business: true },
  { feature: "Green Coins multiplier", free: "1x", pro: "2x", business: "3x" },
  { feature: "Print Shop Counter Instruction Cards", free: true, pro: true, business: "Multi-seat" },
];

export default function PricingPage() {
  const { usage, setPlanTierPreview, showToast } = usePrepress();
  const [annual, setAnnual] = useState(true);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<string | null>(null);

  const handleCheckout = async (plan: "student" | "printshop") => {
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
        data.message || "Preview plan activated locally for this session."
      );
    } catch {
      showToast("Could not connect to checkout right now.");
    } finally {
      setLoadingPlan(null);
    }
  };

  const proPrice = annual ? "$3.75" : "$4.99";
  const businessPrice = annual ? "$14.25" : "$19";

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1">
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-12 pb-10 sm:pt-16">
          <div className="max-w-3xl mx-auto text-center space-y-4">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-[-0.035em] leading-[1.04] text-[#1d352a]">
              Simple, transparent print-proof plans.
            </h1>
            <p className="text-base sm:text-lg text-[#52685d] max-w-2xl mx-auto leading-relaxed">
              Every tier processes documents 100% inside your browser. Upgrade anytime or stay free forever using daily runs, Green Coins, and sponsor spots.
            </p>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#e2e8f0] p-1.5 shadow-xs mt-2">
              <button
                type="button"
                onClick={() => setAnnual(false)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors cursor-pointer ${
                  !annual ? "bg-[#16a34a] text-white shadow-xs" : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setAnnual(true)}
                className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors flex items-center gap-2 cursor-pointer ${
                  annual ? "bg-[#ea580c] text-white shadow-xs" : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                <span>Yearly</span>
                <span
                  className={`font-measure text-[11px] px-2 py-0.5 rounded-full font-bold transition-colors ${
                    annual
                      ? "bg-white/20 text-white"
                      : "bg-[#ffedd5] text-[#9a3412]"
                  }`}
                >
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

        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 items-stretch">
            <div className="rounded-3xl bg-white border border-[#e2e8f0] p-8 flex flex-col justify-between shadow-[0_6px_24px_rgba(15,23,42,0.03)]">
              <div>
                <span className="font-measure text-[11px] font-bold uppercase tracking-wider text-[#64748b] bg-[#f1f5f9] px-2.5 py-1 rounded-full inline-block">
                  Starter
                </span>

                <div className="mt-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">Starter</h2>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    For everyday college assignments, resumes, and home inkjet checks.
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-display text-5xl font-extrabold tracking-tight text-[#1d352a]">
                    $0
                  </span>
                  <span className="text-sm text-[#64748b]">/ forever</span>
                </div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>3 fresh preflight & Auto-Fix runs daily</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>3D Bound Book, WebGL 3D Desk & 1:1 Scale</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Earn Green Coins + unlock extra runs via ads</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>All 9 printer profiles & custom mm margins</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <Button
                  size="lg"
                  variant="outline"
                  disabled={usage.planTier === "free"}
                  onClick={() => setPlanTierPreview("free")}
                  className="w-full h-12 rounded-full border-[#e2e8f0] bg-[#f8fafc] hover:bg-[#f1f5f9] text-[#475569] font-bold pressable"
                >
                  {usage.planTier === "free" ? "Current Plan" : "Switch to Starter"}
                </Button>
              </div>
            </div>

            <div
              className={`group rounded-3xl bg-white border-2 border-[#e2e8f0] p-8 flex flex-col justify-between shadow-[0_10px_32px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-1 ${
                annual
                  ? "hover:border-[#ea580c] hover:shadow-[0_22px_44px_-14px_rgba(234,88,12,0.24)]"
                  : "hover:border-[#16a34a] hover:shadow-[0_22px_44px_-14px_rgba(22,163,74,0.24)]"
              }`}
            >
              <div>
                <span
                  className={`font-measure text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full inline-block transition-colors ${
                    annual
                      ? "bg-[#fff5eb] text-[#9a3412]"
                      : "bg-[#ecfdf3] text-[#15803d]"
                  }`}
                >
                  Most Popular
                </span>

                <div className="mt-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">Pro</h2>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    Unlimited theses, lab manuals, portfolios, and 300 DPI photo albums.
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-display text-5xl font-extrabold tracking-tight text-[#1d352a]">
                    {proPrice}
                  </span>
                  <span className="text-sm text-[#64748b]">/ month</span>
                </div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Unlimited PDF, Word (.docx) & Photo runs</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>8-Up 300 DPI 4×6 Passport Photo Sheet export</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Spiral, Soft-Bind & University Thesis Auto-Fix</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Zero sponsor ads + 2x Green Coins rewards</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <Button
                  size="lg"
                  variant="outline"
                  disabled={loadingPlan === "student" || usage.planTier === "student"}
                  onClick={() => void handleCheckout("student")}
                  className={`w-full h-12 rounded-full border-[#cbd5e1] bg-white text-[#1d352a] font-bold gap-2 transition-colors duration-200 pressable ${
                    annual
                      ? "group-hover:bg-[#ea580c] group-hover:text-white group-hover:border-[#ea580c] hover:bg-[#f97316] hover:text-white hover:border-[#f97316]"
                      : "group-hover:bg-[#16a34a] group-hover:text-white group-hover:border-[#16a34a] hover:bg-[#15803d] hover:text-white hover:border-[#15803d]"
                  }`}
                >
                  <Rocket className="size-4" />
                  <span>
                    {usage.planTier === "student"
                      ? "Active Plan"
                      : loadingPlan === "student"
                        ? "Preparing checkout..."
                        : "Upgrade to Pro"}
                  </span>
                </Button>
              </div>
            </div>

            <div
              className={`group rounded-3xl bg-white border-2 border-[#e2e8f0] p-8 flex flex-col justify-between shadow-[0_10px_32px_rgba(15,23,42,0.05)] transition-all duration-200 hover:-translate-y-1 ${
                annual
                  ? "hover:border-[#ea580c] hover:shadow-[0_22px_44px_-14px_rgba(234,88,12,0.24)]"
                  : "hover:border-[#16a34a] hover:shadow-[0_22px_44px_-14px_rgba(22,163,74,0.24)]"
              }`}
            >
              <div>
                <span className="font-measure text-[11px] font-bold uppercase tracking-wider text-[#64748b] bg-[#f1f5f9] px-2.5 py-1 rounded-full inline-block">
                  Business
                </span>

                <div className="mt-4">
                  <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">Business</h2>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    Commercial press precision for copy centers, print shops, and photo labs.
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-display text-5xl font-extrabold tracking-tight text-[#1d352a]">
                    {businessPrice}
                  </span>
                  <span className="text-sm text-[#64748b]">/ month</span>
                </div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Everything in Pro</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Commercial 6 mm Bleed & Hairline Trim Marks</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Duplex odd/even mirrored spine imposition</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Multi-counter Print Shop Instruction Cards</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <Button
                  size="lg"
                  variant="outline"
                  disabled={loadingPlan === "printshop" || usage.planTier === "printshop"}
                  onClick={() => void handleCheckout("printshop")}
                  className={`w-full h-12 rounded-full border-[#cbd5e1] bg-white text-[#1d352a] font-bold gap-2 transition-colors duration-200 pressable ${
                    annual
                      ? "group-hover:bg-[#ea580c] group-hover:text-white group-hover:border-[#ea580c] hover:bg-[#f97316] hover:text-white hover:border-[#f97316]"
                      : "group-hover:bg-[#16a34a] group-hover:text-white group-hover:border-[#16a34a] hover:bg-[#15803d] hover:text-white hover:border-[#15803d]"
                  }`}
                >
                  <Rocket className="size-4" />
                  <span>
                    {usage.planTier === "printshop"
                      ? "Active Plan"
                      : loadingPlan === "printshop"
                        ? "Preparing checkout..."
                        : "Upgrade to Business"}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-10 sheet-card rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 flex-1 min-w-0">
              <GoldCoin3D size={44} />
              <div className="space-y-1 flex-1 min-w-0">
                <h3 className="font-display text-lg font-bold text-[#1d352a]">
                  How Green Coins work
                </h3>
                <p className="text-sm text-[#52685d] leading-relaxed">
                  Every time you inspect a PDF, Word document, or photo in Studio, you earn <strong className="text-[#1d352a]">+3 Green Coins</strong> automatically. Once your daily runs reach 0/3, redeem <strong className="text-[#1d352a]">15 Green Coins</strong> per run to top up your credits and keep printing mistake-free.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 w-full lg:w-auto shrink-0">
              <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-4 py-2.5 text-center min-w-[120px]">
                <div className="font-measure text-base font-bold text-[#15803d]">+3 Coins</div>
                <div className="text-[11px] text-[#52685d] mt-0.5">Per file check</div>
              </div>
              <div className="rounded-xl bg-[#fff7ed] border border-[#fed7aa] px-4 py-2.5 text-center min-w-[120px]">
                <div className="font-measure text-base font-bold text-[#ea580c]">15 Coins</div>
                <div className="text-[11px] text-[#52685d] mt-0.5">Redeem +1 run</div>
              </div>
            </div>
          </div>
        </section>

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
                    <th className="py-3.5 px-4 text-center text-[#1d352a]">Pro</th>
                    <th className="py-3.5 px-4 text-center text-[#1d352a]">Business</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebf2e8]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-[#f9fcf7]">
                      <td className="py-3.5 px-6 font-medium text-[#1d352a]">{row.feature}</td>
                      {[row.free, row.pro, row.business].map((val, i) => (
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
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#9a3412] hover:text-[#ea580c] transition-colors"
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
