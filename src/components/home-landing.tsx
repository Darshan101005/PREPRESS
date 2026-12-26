"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  ArrowRight,
  BookOpen,
  Camera,
  Check,
  Layers,
  Lock,
  Move3d,
  Rocket,
  Ruler,
  ScanLine,
  ShieldCheck,
} from "lucide-react";
import { StudioViewTab, usePrepress } from "@/context/prepress-context";
import { computePlanPricing } from "@/lib/site-settings-types";
import { SiteFooter, SiteHeader } from "./site-shell";
import { GoldCoin3D } from "./brand-assets";
import { HeroProofSpecimen } from "./hero-proof-specimen";
import { LiquidUploadZone } from "./liquid-upload-zone";
import { GlobalDropCatcher } from "./global-drop-catcher";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

interface WalkthroughView {
  id: StudioViewTab;
  label: string;
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
  icon: React.ReactNode;
}

const WALKTHROUGH_VIEWS: WalkthroughView[] = [
  {
    id: "simulator",
    label: "2D Blueprint",
    eyebrow: "MILLIMETER PRECISION",
    title: "See exact printer blind-spots and binding zones before printing",
    description:
      "Inspect every single page on a calibrated drafting grid with live overlays for hardware roller cutoffs, spiral punch holes, soft-bind spine curves, safe zones, and ruler guides.",
    bullets: [
      "8 real printer profiles (HP, Canon, Epson, Brother, Commercial Press, Photo Lab) + Custom mm",
      "Color simulations (Inkjet matte, B&W toner, Draft) & ±15 mm X/Y nudges",
      "Instant Before / Auto-Fixed preview toggle plus 160% inspection zoom",
    ],
    icon: <ScanLine className="size-4" />,
  },
  {
    id: "book",
    label: "3D Book",
    eyebrow: "FACING SPREADS & SPINE",
    title: "Flip through your bound document like a real finished book",
    description:
      "Preview single pages or open odd/even spreads with selectable cover colors, live spine millimeter thickness by paper gsm (70–260 gsm), and duplex gutter mirroring.",
    bullets: [
      "Supports Spiral, Soft-Bind, Hardbind, Comb, Ring Binder & Saddle Booklet",
      "Real paper stock thickness calculation (70 gsm office to 260 gsm photo)",
      "Drag sideways or tap arrows to flip spreads and spot spine collisions",
    ],
    icon: <BookOpen className="size-4" />,
  },
  {
    id: "desk",
    label: "3D Desk",
    eyebrow: "WEBGL REAL-WORLD SCALE",
    title: "Compare your actual print next to real 3D desk objects",
    description:
      "No broken WebXR required. View your document mapped onto a sunlit 3D sheet beside a 145 mm metal pen, an 85.6 mm EMV card, and a 154 mm smartphone to judge readability immediately.",
    bullets: [
      "True-to-millimeter Three.js PBR desk scene running smoothly in any browser",
      "Toggle individual desk objects and A4 reference mat on or off",
      "Spot tiny charts, cramped photos, or undersized fonts in seconds",
    ],
    icon: <Move3d className="size-4" />,
  },
  {
    id: "ruler",
    label: "1:1 Ruler",
    eyebrow: "CREDIT-CARD CALIBRATED",
    title: "Hold any card against your screen to view exact 1:1 physical size",
    description:
      "Match an ISO ID-1 debit or student ID card (85.6 × 54.0 mm) once to lock your display PPI, then drag the digital caliper across any heading, chart, or photo to read its printed size in mm and cm.",
    bullets: [
      "Calibrates any laptop, desktop monitor, or tablet within ±0.2 mm",
      "Live cm rulers on top and left edges of your exact physical sheet",
      "Drag-to-measure box reads printed dimensions of any diagram or photo",
    ],
    icon: <Ruler className="size-4" />,
  },
  {
    id: "camera",
    label: "Camera Overlay",
    eyebrow: "UNIVERSAL TABLETOP CHECK",
    title: "Align your sheet over a real desk or photo frame via live camera",
    description:
      "Point your laptop or phone camera at a blank A4 sheet or tabletop photo frame and slide opacity and scale to double-check framing in your actual space.",
    bullets: [
      "Works on iOS Safari, Android Chrome, and Desktop webcams",
      "Live video stays 100% on-device and stops the instant you leave the tab",
      "Ideal for verifying photo-frame proportions and wall poster impact",
    ],
    icon: <Camera className="size-4" />,
  },
];

export function HomeLanding() {
  const {
    settings,
    usage,
    hydrated,
    siteSettings,
    settingsLoaded,
    isAnalyzing,
    errorMsg,
    updateSettings,
    handleFileIncoming,
    loadSampleReport,
    loadSamplePhoto,
    showToast,
  } = usePrepress();

  const [activeWalkthrough, setActiveWalkthrough] = useState<StudioViewTab>("simulator");
  const [annual, setAnnual] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [checkoutBanner, setCheckoutBanner] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const pricingReady = hydrated && settingsLoaded;
  const p = siteSettings.pricing;
  const c = siteSettings.coins;
  const dodoEnabled = siteSettings.payments.dodo.enabled;

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".home-hero-in", {
          y: 18,
          opacity: 0,
          duration: 0.6,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from(".disaster-card", {
          y: 22,
          opacity: 0,
          duration: 0.55,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: ".disasters-grid",
            start: "top 86%",
            once: true,
          },
        });
      });
    },
    { scope: rootRef }
  );

  const handleCheckout = async (plan: "pro" | "business") => {
    const disabledNotice = (siteSettings.payments.disabledMessage || "").trim();
    if (!dodoEnabled) {
      if (disabledNotice) {
        setCheckoutBanner(disabledNotice);
      }
      return;
    }
    setLoadingPlan(plan);
    setCheckoutBanner(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan, billing: annual ? "yearly" : "monthly" }),
      });
      const data = await res.json();
      if (data.mode === "live" && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      const nextMsg = String(data.error || data.message || disabledNotice || "").trim();
      if (nextMsg) {
        setCheckoutBanner(nextMsg);
      }
    } catch {
      showToast("Could not connect to checkout right now.");
    } finally {
      setLoadingPlan(null);
    }
  };

  const currentView =
    WALKTHROUGH_VIEWS.find((v) => v.id === activeWalkthrough) ?? WALKTHROUGH_VIEWS[0];
  const starterPricing = computePlanPricing("free", usage.pricingCurrency, p);
  const proPricing = computePlanPricing("pro", usage.pricingCurrency, p);
  const bizPricing = computePlanPricing("business", usage.pricingCurrency, p);
  const maxYearlyDiscount = Math.max(proPricing.discountPercent, bizPricing.discountPercent);
  const yearlyBadgeLabel =
    proPricing.discountPercent === bizPricing.discountPercent
      ? `Save ${proPricing.discountPercent}%`
      : `Up to ${maxYearlyDiscount}% off`;

  return (
    <div ref={rootRef} className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <GlobalDropCatcher
        onDropFile={(f) => void handleFileIncoming(f, true)}
        title="Drop your file to open in Prepress Studio"
        subtitle={
          settings.mode === "photo"
            ? "Supports JPG, PNG, and WebP photos (or drop any PDF / Word .docx)"
            : "Supports PDF, Word (.docx), and Photos (JPG, PNG, WebP)"
        }
        disabled={isAnalyzing}
      />
      <SiteHeader />

      <main className="flex-1">
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-6 pb-10 sm:pt-8 sm:pb-12 lg:min-h-[calc(100svh-72px)] lg:flex lg:items-center lg:py-8">
          <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-5 sm:space-y-6 text-center lg:text-left">
              <div className="home-hero-in inline-flex items-center gap-2 rounded-full bg-white border border-[#cde5d0] px-3.5 py-1.5 text-[11px] sm:text-xs font-bold text-[#15803d] shadow-xs">
                <Lock className="size-3.5 shrink-0" />
                <span>100% Browser-Private · Files Never Leave Your Device</span>
              </div>

              <h1 className="home-hero-in font-display text-[2.25rem] sm:text-[3.15rem] lg:text-[3.65rem] xl:text-[4rem] font-extrabold tracking-[-0.035em] leading-[1.05] text-[#1d352a]">
                Verify every millimeter before paper leaves the tray.
              </h1>

              <p className="home-hero-in text-sm sm:text-base lg:text-[1.0625rem] text-[#52685d] leading-[1.6] max-w-[52ch] mx-auto lg:mx-0">
                Inspect any PDF, Word (.docx), or Photo Lab image inside a calm, browser-local Studio with millimeter overlays, 3D bound books, real-size desk proofing, and one-click Auto-Fix.
              </p>

              <div className="home-hero-in flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
                <a
                  href="#quick-upload"
                  className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-sm sm:text-[15px] shadow-[0_10px_24px_-10px_rgba(234,88,12,0.65)] transition-colors pressable"
                >
                  <span>Get Started</span>
                  <ArrowRight className="size-4" />
                </a>
                <Link
                  href="/studio"
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-white hover:bg-[#ecfdf3] border border-[#cde0ca] hover:border-[#16a34a] text-[#1d352a] font-bold text-sm sm:text-[15px] shadow-2xs transition-colors pressable"
                >
                  <ScanLine className="size-4 text-[#16a34a]" />
                  <span>Open Studio</span>
                </Link>
              </div>

              <div className="home-hero-in flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 pt-1 text-xs font-semibold text-[#52685d]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[#16a34a] shrink-0" />
                  <span>{p.starterDailyChecks} free checks / day</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[#16a34a] shrink-0" />
                  <span>No sign-up required</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[#16a34a] shrink-0" />
                  <span>PDF, Word &amp; Photo Lab</span>
                </span>
              </div>
            </div>

            <div className="lg:col-span-6 home-hero-in">
              <HeroProofSpecimen
                onDropFile={(f) => void handleFileIncoming(f, true)}
                isAnalyzing={isAnalyzing}
              />
            </div>
          </div>
        </section>

        <section
          id="quick-upload"
          className="scroll-mt-24 max-w-[920px] mx-auto px-5 sm:px-8 pt-4 pb-16 sm:pt-6 sm:pb-20"
        >
          <div className="text-center max-w-xl mx-auto mb-6 space-y-2">
            <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#16a34a]">
              INSTANT LOCAL PREFLIGHT
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] text-[#1d352a]">
              Drop your file to inspect it right away
            </h2>
            <p className="text-xs sm:text-sm text-[#52685d]">
              Switch between Document Studio and Photo Lab below, or try a built-in sample in one click.
            </p>
          </div>

          <LiquidUploadZone
            mode={settings.mode}
            onModeChange={(m) =>
              updateSettings(
                m === "photo"
                  ? { mode: "photo", paperSizeId: "photo-4x6" }
                  : { mode: "document", paperSizeId: "a4" }
              )
            }
            onDropFile={(f) => void handleFileIncoming(f, true)}
            onSampleReport={() => void loadSampleReport(true, "simulator")}
            onSamplePhoto={() => void loadSamplePhoto(true, "simulator")}
            isAnalyzing={isAnalyzing}
            errorMsg={errorMsg}
          />
        </section>

        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-9">
            <div className="max-w-2xl space-y-2.5">
              <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#ea580c]">
                WHY PRINTS FAIL
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#1d352a]">
                Four quiet disasters that waste paper and print-shop money.
              </h2>
            </div>
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#9a3412] hover:text-[#ea580c] transition-colors shrink-0"
            >
              <span>Inspect your file in Studio</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="disasters-grid grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="disaster-card rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col justify-between gap-4 hover:border-[#bbf7d0] transition-colors">
              <div className="h-52 rounded-xl bg-[#f7faf5] border border-[#e3ede0] p-4 flex items-center justify-center">
                <div className="w-[148px] h-[176px] rounded-[4px] bg-white border border-[#d6e4d3] shadow-xs p-3 relative overflow-hidden flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="h-2.5 w-3/4 rounded bg-[#cbd9c6]" />
                    <div className="h-1.5 w-full rounded bg-[#e6efe4]" />
                    <div className="h-1.5 w-5/6 rounded bg-[#e6efe4]" />
                    <div className="h-1.5 w-11/12 rounded bg-[#e6efe4]" />
                    <div className="h-12 w-full rounded bg-[#f4fbf6] border border-[#dce7d8] mt-1" />
                    <div className="h-1.5 w-4/5 rounded bg-[#e6efe4]" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-8 bg-[#ea580c]/16 border-t border-dashed border-[#ea580c] flex items-center justify-between px-2.5">
                    <span className="font-measure text-[8.5px] font-bold text-[#9a3412]">
                      12.7 mm Band
                    </span>
                    <span className="font-measure text-[8.5px] line-through text-[#9a3412] font-bold">
                      Page 12
                    </span>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-extrabold text-[#1d352a]">
                  Clipped footers & page numbers
                </h3>
                <p className="text-xs text-[#52685d] leading-relaxed">
                  Home and campus inkjets grip the bottom 12.7 mm under feed rollers, silently slicing off page numbers and signatures.
                </p>
              </div>
            </div>

            <div className="disaster-card rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col justify-between gap-4 hover:border-[#bbf7d0] transition-colors">
              <div className="h-52 rounded-xl bg-[#f7faf5] border border-[#e3ede0] p-4 flex items-center justify-center">
                <div className="w-[148px] h-[176px] rounded-[4px] bg-white border border-[#d6e4d3] shadow-xs relative overflow-hidden">
                  <div className="absolute inset-y-0 left-0 w-7 bg-[#ea580c]/16 border-r border-dashed border-[#ea580c] flex flex-col justify-evenly items-center py-2.5">
                    {[0, 1, 2, 3, 4, 5, 6].map((n) => (
                      <span key={n} className="size-2 rounded-full bg-[#1d352a]/75" />
                    ))}
                  </div>
                  <div className="pl-5 pr-3 pt-4 space-y-2.5">
                    <div className="text-[10px] font-bold text-[#9a3412] leading-tight">
                      1. Chapter Heading
                    </div>
                    <div className="h-1.5 w-full rounded bg-[#d7e5d4]" />
                    <div className="h-1.5 w-11/12 rounded bg-[#e8f0e6]" />
                    <div className="h-1.5 w-4/5 rounded bg-[#e8f0e6]" />
                    <div className="h-1.5 w-full rounded bg-[#e8f0e6]" />
                    <div className="h-12 w-full rounded bg-[#fff7ed] border border-[#fed7aa]" />
                    <div className="h-1.5 w-3/4 rounded bg-[#e8f0e6]" />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-extrabold text-[#1d352a]">
                  Swallowed binding edges
                </h3>
                <p className="text-xs text-[#52685d] leading-relaxed">
                  Spiral punches and thermal soft-bind glue eat 15–22 mm into the spine, perforating the first letters on every page.
                </p>
              </div>
            </div>

            <div className="disaster-card rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col justify-between gap-4 hover:border-[#bbf7d0] transition-colors">
              <div className="h-52 rounded-xl bg-[#f7faf5] border border-[#e3ede0] p-4 flex items-center justify-center gap-2.5">
                <div className="w-[74px] h-[112px] rounded-[4px] bg-white border border-[#cde0ca] shadow-2xs p-2 space-y-1.5">
                  <div className="h-2 w-3/4 bg-[#cde0ca] rounded" />
                  <div className="h-1.5 w-full bg-[#e6efe4] rounded" />
                  <div className="h-1.5 w-4/5 bg-[#e6efe4] rounded" />
                  <div className="h-1.5 w-11/12 bg-[#e6efe4] rounded" />
                  <div className="h-6 w-full bg-[#f4fbf6] rounded mt-1" />
                </div>
                <div className="w-[80px] h-[122px] rounded-[4px] bg-[#fff5eb] border-2 border-dashed border-[#ea580c] shadow-xs flex flex-col items-center justify-center text-center p-1.5 gap-1">
                  <span className="font-measure text-[11px] font-bold text-[#9a3412]">P.5</span>
                  <span className="text-[9px] font-bold tracking-wide text-[#c2410c]">BLANK</span>
                </div>
                <div className="w-[74px] h-[112px] rounded-[4px] bg-white border border-[#cde0ca] shadow-2xs p-2 space-y-1.5">
                  <div className="h-2 w-2/3 bg-[#cde0ca] rounded" />
                  <div className="h-1.5 w-full bg-[#e6efe4] rounded" />
                  <div className="h-1.5 w-5/6 bg-[#e6efe4] rounded" />
                  <div className="h-1.5 w-4/5 bg-[#e6efe4] rounded" />
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-extrabold text-[#1d352a]">
                  Accidental blank pages
                </h3>
                <p className="text-xs text-[#52685d] leading-relaxed">
                  Stray Word section breaks leave empty sheets that break double-sided chapter alignment and pad print-shop bills.
                </p>
              </div>
            </div>

            <div className="disaster-card rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col justify-between gap-4 hover:border-[#bbf7d0] transition-colors">
              <div className="h-52 rounded-xl bg-[#f7faf5] border border-[#e3ede0] p-4 flex items-center justify-center">
                <div className="relative w-full max-w-[210px] h-[136px] rounded-lg bg-gradient-to-br from-[#dcfce7] via-[#bbf7d0] to-[#fed7aa] border border-[#86efac] shadow-xs overflow-hidden flex items-center justify-center">
                  <div className="absolute inset-y-0 left-0 w-6 bg-[#ea580c]/28 border-r-2 border-dashed border-[#ea580c]" />
                  <div className="absolute inset-y-0 right-0 w-6 bg-[#ea580c]/28 border-l-2 border-dashed border-[#ea580c]" />
                  <span className="font-measure text-[11px] font-bold text-[#1d352a] bg-white/95 px-2.5 py-1 rounded-md shadow-xs">
                    -17% Edge Crop
                  </span>
                </div>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-base font-extrabold text-[#1d352a]">
                  Unexpected photo-lab crops
                </h3>
                <p className="text-xs text-[#52685d] leading-relaxed">
                  Modern 16:9 smartphone photos lose up to 17% of their edges on 4×6 or 5×7 lab paper unless you preview crop pan or add borders.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-22">
          <div className="rounded-3xl bg-white border border-[#dce7d8] p-6 sm:p-10 shadow-xs space-y-8">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
              <div className="max-w-2xl space-y-2.5">
                <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#16a34a]">
                  HOW PREPRESS WORKS
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#1d352a]">
                  Five inspection views inside one calm workspace.
                </h2>
                <p className="text-sm sm:text-base text-[#52685d]">
                  Switch seamlessly between 2D millimeter blueprints, interactive 3D bound books, WebGL real-size desk scaling, 1:1 calibrated rulers, and live camera overlays.
                </p>
              </div>

              <div className="inline-flex flex-wrap lg:flex-nowrap items-center gap-1 rounded-full bg-[#f1f5f9] border border-[#e2e8f0] p-1 shrink-0">
                {WALKTHROUGH_VIEWS.map((view) => {
                  const isActive = view.id === activeWalkthrough;
                  return (
                    <button
                      key={view.id}
                      type="button"
                      onClick={() => setActiveWalkthrough(view.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                        isActive
                          ? "bg-[#ea580c] text-white shadow-xs"
                          : "text-[#475569] hover:text-[#1d352a] hover:bg-white/70"
                      }`}
                    >
                      {view.icon}
                      <span>{view.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center pt-2">
              <div className="lg:col-span-5 space-y-5">
                <span className="font-measure text-[11px] font-bold uppercase tracking-wider text-[#15803d] bg-[#ecfdf3] border border-[#bbf7d0] px-2.5 py-1 rounded-full inline-block">
                  {currentView.eyebrow}
                </span>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1d352a] leading-[1.12]">
                  {currentView.title}
                </h3>
                <p className="text-sm text-[#52685d] leading-relaxed">
                  {currentView.description}
                </p>
                <ul className="space-y-2.5">
                  {currentView.bullets.map((b) => (
                    <li key={b} className="flex items-start gap-2.5 text-sm text-[#2a4536]">
                      <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Button
                    type="button"
                    size="lg"
                    onClick={() => void loadSampleReport(true, currentView.id)}
                    className="h-11 px-6 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 shadow-sm pressable"
                  >
                    <span>Try {currentView.label} in Studio</span>
                    <ArrowRight className="size-4" />
                  </Button>
                  <button
                    type="button"
                    onClick={() =>
                      void loadSamplePhoto(
                        true,
                        currentView.id === "book" ? "simulator" : currentView.id
                      )
                    }
                    className="text-xs font-bold text-[#15803d] hover:text-[#16a34a] underline underline-offset-4 cursor-pointer"
                  >
                    Or open Photo Lab sample
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="rounded-2xl drafting-mat border border-[#d6e4d3] p-6 sm:p-8 min-h-[330px] flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-measure text-[#52685d] mb-4">
                    <span className="inline-flex items-center gap-1.5 font-bold text-[#1d352a]">
                      <span className="size-2 rounded-full bg-[#16a34a]" />
                      Prepress Studio · {currentView.label}
                    </span>
                    <span>ISO A4 · 210 × 297 mm</span>
                  </div>

                  {activeWalkthrough === "simulator" && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center my-auto">
                      <div className="sm:col-span-7 mx-auto w-full max-w-[230px] aspect-[210/270] bg-white rounded-[4px] sheet-elevated relative overflow-hidden border border-[#dce7d8]">
                        <div className="absolute inset-y-0 left-0 w-7 bg-[#ea580c]/15 border-r-2 border-[#ea580c] flex flex-col justify-evenly items-center py-3">
                          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                            <span key={i} className="size-1.5 rounded-full bg-[#1d352a]/70" />
                          ))}
                        </div>
                        <div className="absolute inset-x-0 bottom-0 h-5 bg-[#dc2626]/15 border-t border-dashed border-[#dc2626]" />
                        <div className="absolute top-3 bottom-7 left-9 right-3 border border-dashed border-[#16a34a]/75 p-2.5 space-y-2">
                          <div className="h-2 w-3/4 rounded bg-[#1d352a]/15" />
                          <div className="h-1.5 w-full rounded bg-[#e5ede3]" />
                          <div className="h-1.5 w-5/6 rounded bg-[#e5ede3]" />
                          <div className="h-14 w-full rounded bg-[#ecfdf3] border border-[#bbf7d0] flex items-center justify-center font-measure text-[9px] text-[#15803d] font-bold">
                            SAFE PRINT FRAME
                          </div>
                        </div>
                      </div>
                      <div className="sm:col-span-5 space-y-2.5">
                        <div className="rounded-xl bg-white border border-[#dce7d8] p-3">
                          <div className="font-measure text-[10px] text-[#52685d]">READINESS</div>
                          <div className="font-measure text-xl font-bold text-[#16a34a]">94 / 100</div>
                        </div>
                        <div className="rounded-xl bg-white border border-[#dce7d8] p-3">
                          <div className="font-measure text-[10px] text-[#52685d]">ACTIVE OVERLAYS</div>
                          <div className="text-xs font-semibold text-[#1d352a] mt-0.5">
                            Red Zone · Binding · Safe Frame · Rulers
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#fff5eb] border border-[#fdba74] p-3 text-xs font-semibold text-[#9a3412]">
                          Auto-Fix shifts content clear in 1 click
                        </div>
                      </div>
                    </div>
                  )}

                  {activeWalkthrough === "book" && (
                    <div className="flex flex-col items-center justify-center gap-4 my-auto py-2">
                      <div className="flex items-stretch p-2 rounded-lg bg-[#16a34a] shadow-lg">
                        <div className="w-32 sm:w-40 h-44 bg-white border-r border-[#dce7d8] p-3 flex flex-col justify-between">
                          <div className="space-y-1.5">
                            <div className="h-2 w-2/3 bg-[#d7e5d4] rounded" />
                            <div className="h-1.5 w-full bg-[#ebf2e9] rounded" />
                            <div className="h-1.5 w-4/5 bg-[#ebf2e9] rounded" />
                          </div>
                          <span className="font-measure text-[9px] text-[#15803d]">p.2 (Even)</span>
                        </div>
                        <div className="w-2.5 bg-[#e2ece0] flex flex-col justify-evenly items-center py-2">
                          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                            <span key={i} className="w-4 h-1 rounded-full bg-[#94a3b8]" />
                          ))}
                        </div>
                        <div className="w-32 sm:w-40 h-44 bg-white p-3 flex flex-col justify-between">
                          <div className="space-y-1.5">
                            <div className="h-2 w-3/4 bg-[#d7e5d4] rounded" />
                            <div className="h-16 w-full rounded bg-[#ecfdf3] border border-[#bbf7d0]" />
                          </div>
                          <span className="font-measure text-[9px] text-[#15803d] self-end">
                            p.3 (Odd)
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                        <span className="rounded-full bg-white border border-[#dce7d8] px-3 py-1 font-measure text-[#1d352a]">
                          Stock: 100 gsm · Spine 4.8 mm
                        </span>
                        <span className="rounded-full bg-[#ecfdf3] border border-[#bbf7d0] px-3 py-1 font-semibold text-[#15803d]">
                          5 Cover Colors
                        </span>
                      </div>
                    </div>
                  )}

                  {activeWalkthrough === "desk" && (
                    <div className="flex flex-col items-center justify-center gap-4 my-auto py-2">
                      <div className="flex flex-wrap items-end justify-center gap-5">
                        <div className="w-7 h-44 rounded-sm bg-gradient-to-b from-[#f1f5f9] via-white to-[#e2e8f0] border border-[#cbd5e1] shadow-xs flex flex-col justify-between py-2 px-1">
                          {[0, 5, 10, 15, 20, 25, 30].map((cm) => (
                            <div key={cm} className="flex items-center gap-0.5">
                              <span className="w-2 h-px bg-[#475569]" />
                              <span className="font-measure text-[6px] text-[#475569] leading-none">
                                {cm}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="w-36 h-48 rounded-[3px] bg-white border border-[#cde0ca] shadow-md p-3 flex flex-col justify-between">
                          <span className="font-measure text-[8.5px] text-[#15803d] font-bold">
                            YOUR SHEET (A4)
                          </span>
                          <div className="space-y-1.5">
                            <div className="h-2 w-4/5 bg-[#d7e5d4] rounded" />
                            <div className="h-1.5 w-full bg-[#ebf2e9] rounded" />
                            <div className="h-16 w-full rounded bg-[#f4fbf6] border border-[#bbf7d0]" />
                          </div>
                          <span className="font-measure text-[8px] text-[#52685d]">210 × 297 mm</span>
                        </div>

                        <div className="space-y-2.5">
                          <div className="w-28 h-[72px] rounded-xl bg-gradient-to-br from-[#fff5eb] to-[#ffedd5] border border-[#fdba74] p-2.5 flex flex-col justify-between shadow-xs">
                            <span className="w-5 h-3.5 rounded-xs bg-[#fbbf24]/75 border border-[#d97706]" />
                            <span className="font-measure text-[8.5px] font-bold text-[#9a3412]">
                              Card · 85.6 mm
                            </span>
                          </div>
                          <div className="w-28 h-12 rounded-xl bg-white border border-[#cbd5e1] px-2.5 py-2 flex items-center justify-between shadow-xs">
                            <span className="w-2 h-7 rounded-full bg-[#334155]" />
                            <div className="text-right">
                              <div className="font-measure text-[8px] font-bold text-[#1d352a]">
                                Phone
                              </div>
                              <div className="font-measure text-[8px] text-[#52685d]">154 mm</div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
                        <span className="rounded-full bg-white border border-[#dce7d8] px-3 py-1 font-semibold text-[#1d352a]">
                          Drag & rotate props freely
                        </span>
                        <span className="rounded-full bg-[#fff5eb] border border-[#fdba74] px-3 py-1 font-measure font-bold text-[#9a3412]">
                          1:1 WebGL Scale
                        </span>
                      </div>
                    </div>
                  )}

                  {activeWalkthrough === "ruler" && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center my-auto py-1">
                      <div className="sm:col-span-7 mx-auto w-full max-w-[260px] rounded-lg bg-white border border-[#cde0ca] shadow-md overflow-hidden">
                        <div className="h-4 bg-[#f7faf5] border-b border-[#cde0ca] flex pl-4">
                          {[0, 4, 8, 12, 16, 20].map((cm) => (
                            <div
                              key={cm}
                              className="flex-1 border-l border-[#94a3b8]/70 font-measure text-[7px] text-[#3d5448] pl-0.5 leading-4"
                            >
                              {cm}
                            </div>
                          ))}
                        </div>
                        <div className="flex">
                          <div className="w-4 bg-[#f7faf5] border-r border-[#cde0ca] flex flex-col">
                            {[0, 5, 10, 15, 20, 25].map((cm) => (
                              <div
                                key={cm}
                                className="flex-1 border-t border-[#94a3b8]/70 font-measure text-[6.5px] text-[#3d5448] pl-0.5 pt-0.5"
                              >
                                {cm}
                              </div>
                            ))}
                          </div>
                          <div className="flex-1 p-3 relative min-h-[170px] space-y-2">
                            <div className="h-2 w-2/3 rounded bg-[#d7e5d4]" />
                            <div className="h-1.5 w-full rounded bg-[#ebf2e9]" />
                            <div className="h-1.5 w-5/6 rounded bg-[#ebf2e9]" />
                            <div className="relative mt-2 h-20 rounded border-2 border-[#ea580c] bg-[#ea580c]/12 flex items-center justify-center">
                              <span className="rounded-full bg-white border border-[#fdba74] px-2.5 py-0.5 font-measure text-[9.5px] font-bold text-[#9a3412] shadow-2xs">
                                118.4 × 64.2 mm
                              </span>
                            </div>
                            <div className="h-1.5 w-3/4 rounded bg-[#ebf2e9]" />
                          </div>
                        </div>
                      </div>

                      <div className="sm:col-span-5 space-y-2.5">
                        <div className="rounded-xl bg-white border border-[#dce7d8] p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-[#1d352a]">Card Calibration</span>
                            <span className="font-measure text-[10px] font-bold text-[#16a34a] bg-[#ecfdf3] px-2 py-0.5 rounded-full">
                              Locked
                            </span>
                          </div>
                          <div className="w-full aspect-[85.6/53.98] rounded-xl border-2 border-dashed border-[#16a34a] bg-gradient-to-br from-[#f7faf5] via-white to-[#ecfdf3] p-3.5 flex flex-col justify-between">
                            <div className="flex items-center justify-between">
                              <span className="w-7 h-5 rounded-[4px] bg-gradient-to-br from-[#fcd34d] to-[#f59e0b] border border-[#d97706]/70 shadow-2xs" />
                              <span className="font-measure text-[9px] font-bold tracking-wider uppercase text-[#15803d]">
                                ISO ID-1
                              </span>
                            </div>
                            <div className="space-y-0.5">
                              <div className="font-measure text-xs font-bold text-[#1d352a]">
                                85.6 × 54.0 mm
                              </div>
                              <div className="text-[10px] text-[#52685d]">
                                Standard credit / student card
                              </div>
                            </div>
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#fff5eb] border border-[#fdba74] p-2.5 text-[11px] font-semibold text-[#9a3412]">
                          Drag caliper box to read exact printed mm
                        </div>
                      </div>
                    </div>
                  )}

                  {activeWalkthrough === "camera" && (
                    <div className="flex flex-col items-center justify-center gap-3 my-auto py-1">
                      <div className="w-full max-w-[380px] rounded-xl bg-gradient-to-br from-[#e9f2e6] via-[#f4f8f2] to-[#f8eee3] border border-[#cde0ca] p-4 relative overflow-hidden">
                        <div className="flex items-center justify-between text-[10px] mb-3">
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#cde0ca] px-2.5 py-0.5 font-semibold text-[#15803d]">
                            <Camera className="size-3" />
                            Live Full-Screen Feed
                          </span>
                          <span className="font-measure font-bold text-[#52685d]">
                            A4 Corner Guide
                          </span>
                        </div>

                        <div className="mx-auto w-48 aspect-[297/210] border-2 border-dashed border-[#16a34a] bg-[#16a34a]/6 relative flex items-center justify-center p-2.5">
                          <span className="absolute -top-0.5 -left-0.5 w-3.5 h-3.5 border-t-[3px] border-l-[3px] border-[#16a34a]" />
                          <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 border-t-[3px] border-r-[3px] border-[#16a34a]" />
                          <span className="absolute -bottom-0.5 -left-0.5 w-3.5 h-3.5 border-b-[3px] border-l-[3px] border-[#16a34a]" />
                          <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 border-b-[3px] border-r-[3px] border-[#16a34a]" />
                          <div className="w-full h-full bg-white/90 border-2 border-[#ea580c] p-2 flex flex-col justify-between shadow-sm">
                            <div className="space-y-1">
                              <div className="h-1.5 w-2/3 bg-[#1d352a]/20 rounded" />
                              <div className="h-1 w-full bg-[#dce7d8] rounded" />
                            </div>
                            <div className="h-8 rounded bg-[#ecfdf3] border border-[#bbf7d0]" />
                          </div>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-3 text-[10px] font-measure text-[#3d5448]">
                          <span>Scale: 68%</span>
                          <div className="flex-1 h-1.5 rounded-full bg-[#dce7d8] overflow-hidden">
                            <div className="w-2/3 h-full bg-[#ea580c] rounded-full" />
                          </div>
                          <span>Opacity: 75%</span>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 pt-3 border-t border-[#d6e4d3] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52685d]">
                    <span>Runs locally via WebGL & Canvas</span>
                    <span className="font-measure font-semibold text-[#15803d]">
                      0 bytes uploaded
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-22">
          <div className="max-w-3xl mx-auto text-center space-y-4 mb-10">
            <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#ea580c]">
              SIMPLE PRICING
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#1d352a]">
              Start free every day. Upgrade when you print more.
            </h2>
            <p className="text-sm sm:text-base text-[#52685d]">
              Every tier keeps your files 100% browser-local. Start free with {p.starterDailyChecks} daily checks and Green Coins, or upgrade for ad-free commercial preflight.
            </p>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#e2e8f0] p-1.5 shadow-xs">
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
                  {yearlyBadgeLabel}
                </span>
              </button>
            </div>
          </div>

          {pricingReady && !dodoEnabled && siteSettings.payments.disabledMessage.trim() && (
            <div className="max-w-3xl mx-auto mb-6 rounded-xl bg-[#fff5eb] border border-[#fdba74] px-4 py-3 text-xs sm:text-sm text-[#9a3412] flex items-center gap-2.5">
              <Lock className="size-4 text-[#ea580c] shrink-0" />
              <span>{siteSettings.payments.disabledMessage.trim()}</span>
            </div>
          )}

          {checkoutBanner && checkoutBanner.trim() && (
            <div className="max-w-3xl mx-auto mb-6 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] px-4 py-3 text-xs sm:text-sm text-[#166534] flex items-center gap-2.5">
              <ShieldCheck className="size-4 text-[#16a34a] shrink-0" />
              <span>{checkoutBanner}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            <div className="rounded-3xl bg-white border border-[#e2e8f0] p-8 flex flex-col justify-between shadow-[0_6px_24px_rgba(15,23,42,0.03)]">
              <div>
                <span className="font-measure text-[11px] font-bold uppercase tracking-wider text-[#64748b] bg-[#f1f5f9] px-2.5 py-1 rounded-full inline-block">
                  Starter
                </span>

                <div className="mt-4">
                  <h3 className="font-display text-2xl font-extrabold text-[#1d352a]">Starter</h3>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    For everyday college assignments, resumes, and home inkjet checks.
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-1.5">
                  {!pricingReady ? (
                    <Shimmer className="h-10 w-24 rounded-xl" />
                  ) : (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {starterPricing.monthlyDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ {annual ? "year" : "month"}</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#64748b] mt-1 font-measure">
                  No card required · Free forever
                </div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>{p.starterDailyChecks} verified checks per day</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Earn +{c.freePerCheck} Green Coins per check (redeem {c.redeemCost} for +1 check)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>Document &amp; Photo Studio + DPI Checker &amp; Spine Calculator</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#64748b] shrink-0 mt-0.5" />
                    <span>All 8 printer profiles + Custom mm margins (ad-supported)</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <Link
                  href="/studio"
                  className="w-full h-12 rounded-full border border-[#e2e8f0] bg-[#f8fafc] hover:bg-[#f1f5f9] text-[#475569] font-bold text-sm flex items-center justify-center transition-colors"
                >
                  Start Free
                </Link>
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
                  <h3 className="font-display text-2xl font-extrabold text-[#1d352a]">Pro</h3>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    Unlimited theses, lab manuals, portfolios, and 300 DPI photo labs.
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-2 flex-wrap">
                  {!pricingReady ? (
                    <Shimmer className="h-10 w-28 rounded-xl" />
                  ) : annual ? (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {proPricing.yearlyTotalDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ year</span>
                      {proPricing.discountPercent > 0 && (
                        <span className="font-measure text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
                          Save {proPricing.discountPercent}%
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {proPricing.monthlyDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ month</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#64748b] mt-1.5 font-measure">
                  {!pricingReady ? (
                    <Shimmer className="h-3.5 w-44" />
                  ) : annual ? (
                    `${proPricing.yearlyPerMonthDisplay} / month · One-time · No autopay`
                  ) : (
                    "One-time monthly payment · No autopay"
                  )}
                </div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>{p.proMonthlyChecks.toLocaleString()} checks per month across Studio &amp; all tools</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>Zero advertisements anywhere on the platform</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>Earn +{c.paidPerCheck} Green Coins per check (redeem {c.redeemCost} for +1 check)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>All 8 commercial Prepress tools unlocked</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <Button
                  size="lg"
                  variant="outline"
                  disabled={!pricingReady || !dodoEnabled || loadingPlan === "pro" || usage.planTier === "pro"}
                  onClick={() => void handleCheckout("pro")}
                  className={`w-full h-12 rounded-full border-[#cbd5e1] bg-white text-[#1d352a] font-bold gap-2 transition-colors duration-200 pressable ${
                    annual
                      ? "group-hover:bg-[#ea580c] group-hover:text-white group-hover:border-[#ea580c] hover:bg-[#f97316] hover:text-white hover:border-[#f97316]"
                      : "group-hover:bg-[#16a34a] group-hover:text-white group-hover:border-[#16a34a] hover:bg-[#15803d] hover:text-white hover:border-[#15803d]"
                  }`}
                >
                  {!dodoEnabled && pricingReady ? <Lock className="size-4" /> : <Rocket className="size-4" />}
                  <span>
                    {usage.planTier === "pro"
                      ? "Active Plan"
                      : !dodoEnabled && pricingReady
                        ? "Checkout Paused"
                        : loadingPlan === "pro"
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
                  <h3 className="font-display text-2xl font-extrabold text-[#1d352a]">Business</h3>
                  <p className="text-sm text-[#52685d] mt-1.5 leading-relaxed">
                    High-volume commercial prepress for print shops, agencies, and packaging counters.
                  </p>
                </div>

                <div className="mt-6 flex items-baseline gap-2 flex-wrap">
                  {!pricingReady ? (
                    <Shimmer className="h-10 w-28 rounded-xl" />
                  ) : annual ? (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {bizPricing.yearlyTotalDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ year</span>
                      {bizPricing.discountPercent > 0 && (
                        <span className="font-measure text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
                          Save {bizPricing.discountPercent}%
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <span className="font-display text-4xl font-extrabold tracking-tight text-[#1d352a]">
                        {bizPricing.monthlyDisplay}
                      </span>
                      <span className="text-sm text-[#64748b]">/ month</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#64748b] mt-1.5 font-measure">
                  {!pricingReady ? (
                    <Shimmer className="h-3.5 w-44" />
                  ) : annual ? (
                    `${bizPricing.yearlyPerMonthDisplay} / month · One-time · No autopay`
                  ) : (
                    "One-time monthly payment · No autopay"
                  )}
                </div>

                <ul className="mt-6 pt-6 border-t border-[#edf2f7] space-y-3 text-sm text-[#334155]">
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>{p.businessMonthlyChecks.toLocaleString()} checks per month across Studio &amp; all tools</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>Zero advertisements anywhere on the platform</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>Earn +{c.paidPerCheck} Green Coins per check (redeem {c.redeemCost} for +1 check)</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                    <span>All 8 commercial tools including Packaging &amp; Barcodes</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8 pt-2">
                <Button
                  size="lg"
                  variant="outline"
                  disabled={!pricingReady || !dodoEnabled || loadingPlan === "business" || usage.planTier === "business"}
                  onClick={() => void handleCheckout("business")}
                  className={`w-full h-12 rounded-full border-[#cbd5e1] bg-white text-[#1d352a] font-bold gap-2 transition-colors duration-200 pressable ${
                    annual
                      ? "group-hover:bg-[#ea580c] group-hover:text-white group-hover:border-[#ea580c] hover:bg-[#f97316] hover:text-white hover:border-[#f97316]"
                      : "group-hover:bg-[#16a34a] group-hover:text-white group-hover:border-[#16a34a] hover:bg-[#15803d] hover:text-white hover:border-[#15803d]"
                  }`}
                >
                  {!dodoEnabled && pricingReady ? <Lock className="size-4" /> : <Rocket className="size-4" />}
                  <span>
                    {usage.planTier === "business"
                      ? "Active Plan"
                      : !dodoEnabled && pricingReady
                        ? "Checkout Paused"
                        : loadingPlan === "business"
                          ? "Preparing checkout..."
                          : "Upgrade to Business"}
                  </span>
                </Button>
              </div>
            </div>
          </div>

          <div className="mt-8 rounded-2xl bg-white border border-[#dce7d8] p-6 sm:p-7 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 flex-1 min-w-0">
              <GoldCoin3D size={44} />
              <div className="space-y-1 flex-1 min-w-0">
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1d352a]">
                  How Green Coins work
                </h3>
                <p className="text-xs sm:text-sm text-[#52685d] leading-relaxed">
                  Every time you inspect a PDF, Word document, or photo, you earn <strong className="text-[#1d352a]">+{c.freePerCheck} Green Coins</strong> on Starter or <strong className="text-[#1d352a]">+{c.paidPerCheck} Green Coins</strong> on Pro and Business. Redeem <strong className="text-[#1d352a]">{c.redeemCost} Green Coins</strong> anytime to add an extra preflight check.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 w-full lg:w-auto shrink-0">
              <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-4 py-2.5 text-center min-w-[120px]">
                <div className="font-measure text-base font-bold text-[#15803d]">
                  +{c.freePerCheck} / +{c.paidPerCheck}
                </div>
                <div className="text-[11px] text-[#52685d] mt-0.5">Coins per check</div>
              </div>
              <div className="rounded-xl bg-[#fff7ed] border border-[#fed7aa] px-4 py-2.5 text-center min-w-[120px]">
                <div className="font-measure text-base font-bold text-[#ea580c]">{c.redeemCost} Coins</div>
                <div className="text-[11px] text-[#52685d] mt-0.5">Redeem +1 check</div>
              </div>
            </div>
          </div>
        </section>

        <section id="standards" className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#16a34a]">
                PRINT STANDARDS FAQ
              </span>
              <h2 className="font-display text-3xl font-extrabold tracking-[-0.03em] text-[#1d352a]">
                Straight answers on margins, binding, and privacy.
              </h2>
              <p className="text-sm text-[#52685d] leading-relaxed">
                Starts unbound by default so your file is never boxed in unnecessarily, then unlocks 8 printer profiles (+ Custom mm), 8 binding standards, and dedicated Photo Lab crop & color tools inside Studio.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-sm shadow-sm transition-colors"
                >
                  <span>Open Preflight Studio</span>
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white border border-[#cde0ca] hover:bg-[#ecfdf3] text-[#1d352a] font-bold text-sm transition-colors"
                >
                  <Layers className="size-4 text-[#16a34a]" />
                  <span>Full Plan Matrix</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 sheet-card rounded-2xl p-6 sm:p-7">
              <Accordion defaultValue={["q1"]} className="w-full">
                <AccordionItem value="q1">
                  <AccordionTrigger className="text-base font-bold text-[#1d352a]">
                    Do my confidential PDFs or photos ever leave my device?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#52685d] leading-relaxed">
                    Never. All PDF rendering, Word (.docx) layout inspection, 3D desk mapping, and Auto-Fix PDF/image exports happen locally inside your browser memory with zero server uploads.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="q2">
                  <AccordionTrigger className="text-base font-bold text-[#1d352a]">
                    Why do bottom page numbers disappear on home and campus printers?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#52685d] leading-relaxed">
                    Consumer inkjets (HP DeskJet, Canon PIXMA, Epson EcoTank) hold the trailing bottom{" "}
                    <span className="font-measure text-[#1d352a]">12.7 mm</span> under feed rollers while ejecting a sheet. Prepress highlights this zone and shifts footers safely clear during Auto-Fix.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="q3">
                  <AccordionTrigger className="text-base font-bold text-[#1d352a]">
                    How is Photo Lab Studio different from Document Studio?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#52685d] leading-relaxed">
                    When you upload a photo, Studio automatically switches to Photo Lab mode, hiding book binding and duplex controls while unlocking 4×6, 5×7, 8×10, and 8-Up Passport layouts, Crop Pan X/Y sliders, Brightness/Contrast, Warm/B&W studio looks, and Glossy/Luster/Matte finish previews.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="q4">
                  <AccordionTrigger className="text-base font-bold text-[#1d352a]">
                    Can I use Prepress without paying a subscription?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#52685d] leading-relaxed">
                    Yes. Starter includes {p.starterDailyChecks} verified checks every day, earns +{c.freePerCheck} Green Coins on every file check, and lets you redeem {c.redeemCost} Green Coins for an additional check whenever needed.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
