"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  FileText,
  Image as ImageIcon,
  Layers,
  Lock,
  Move3d,
  Scissors,
  Sparkles,
  Upload,
} from "lucide-react";
import { usePrepress } from "@/context/prepress-context";
import { formatTreesSaved } from "@/lib/usage-store";
import { SiteFooter, SiteHeader } from "./site-shell";
import {
  CarbonEmission3D,
  Droplet3D,
  GoldCoin3D,
  SaveTrees3D,
} from "./brand-assets";
import { HeroProofSpecimen } from "./hero-proof-specimen";
import { MetallicCard } from "./metallic-card";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

export function HomeLanding() {
  const {
    settings,
    usage,
    hydrated,
    isAnalyzing,
    errorMsg,
    updateSettings,
    handleFileIncoming,
    loadSampleReport,
    loadSamplePhoto,
    openEcoModal,
  } = usePrepress();

  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".home-hero-in", {
          y: 18,
          opacity: 0,
          duration: 0.65,
          stagger: 0.08,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from(".showcase-card-reveal", {
          y: 28,
          opacity: 0,
          duration: 0.7,
          stagger: 0.1,
          ease: "power3.out",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: ".showcase-grid",
            start: "top 84%",
            once: true,
          },
        });
      });
    },
    { scope: rootRef }
  );

  return (
    <div ref={rootRef} className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFileIncoming(f, true);
          e.target.value = "";
        }}
      />

      <SiteHeader />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pt-10 pb-20 sm:pt-14 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <h1 className="home-hero-in font-display text-[2.6rem] sm:text-[3.5rem] lg:text-[4.15rem] font-extrabold tracking-[-0.035em] leading-[1.03] text-[#1d352a]">
                Verify every millimeter before paper leaves the tray.
              </h1>

              <p className="home-hero-in text-base sm:text-lg text-[#52685d] leading-[1.6] max-w-[54ch]">
                Upload a PDF, Word (.docx), or Photo Lab image. Prepress opens a dedicated browser-private studio with 3D bound books, WebGL real-size scale proofing, page-by-page diagnostics, and one-click vector Auto-Fix.
              </p>

              {/* Tactile Bright Paper-Glass Intake Bar */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) void handleFileIncoming(dropped, true);
                }}
                className={`home-hero-in sheet-elevated rounded-2xl p-5 border border-[#d6e4d3] space-y-4 transition-colors ${
                  isDragging ? "border-[#16a34a] bg-[#f2fdf5]" : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-xl bg-[#eef4eb] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() => updateSettings({ mode: "document", paperSizeId: "a4" })}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                        settings.mode === "document"
                          ? "bg-white text-[#166534] shadow-xs"
                          : "text-[#52685d] hover:text-[#1d352a]"
                      }`}
                    >
                      <FileText className="size-3.5 text-[#16a34a]" />
                      <span>PDF / Word (.docx)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSettings({ mode: "photo", paperSizeId: "photo-4x6" })}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                        settings.mode === "photo"
                          ? "bg-white text-[#c2410c] shadow-xs"
                          : "text-[#52685d] hover:text-[#1d352a]"
                      }`}
                    >
                      <ImageIcon className="size-3.5 text-[#f97316]" />
                      <span>Photo Lab (300 DPI)</span>
                    </button>
                  </div>

                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803d]">
                    <Lock className="size-3.5" />
                    100% in-browser
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <Button
                    type="button"
                    size="lg"
                    disabled={isAnalyzing}
                    onClick={() => fileInputRef.current?.click()}
                    className="h-12 px-6 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold gap-2 pressable shrink-0 shadow-sm"
                  >
                    <Upload className="size-4" />
                    <span>
                      {isAnalyzing
                        ? "Opening Studio..."
                        : settings.mode === "photo"
                          ? "Choose Photo & Open Studio"
                          : "Choose PDF / DOCX & Open Studio"}
                    </span>
                  </Button>
                  <Link
                    href="/studio"
                    className="inline-flex items-center justify-center gap-1.5 h-12 px-4 rounded-xl border border-[#cde0ca] bg-[#f7faf5] hover:bg-[#ecfdf3] text-sm font-semibold text-[#1d352a] transition-colors"
                  >
                    <span>Open Studio</span>
                    <ArrowRight className="size-4 text-[#16a34a]" />
                  </Link>
                </div>

                {errorMsg && (
                  <div className="rounded-lg bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs text-[#991b1b] flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="pt-3 border-t border-[#e8f0e5] flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#52685d]">
                  <span>Try instant sample in Studio:</span>
                  <button
                    type="button"
                    onClick={() => void loadSampleReport(true)}
                    className="font-bold text-[#16a34a] underline underline-offset-4 hover:text-[#15803d] cursor-pointer"
                  >
                    6-Page College Report (PDF)
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadSamplePhoto(true)}
                    className="font-bold text-[#ea580c] underline underline-offset-4 hover:text-[#c2410c] cursor-pointer"
                  >
                    16:9 Photo Lab Sample
                  </button>
                </div>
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

        {/* LIGHT SATIN PAPER & FROSTED GLASS FEATURE CARDS (Zero Dark Shades!) */}
        <section id="real-size" className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-20">
          <div className="max-w-2xl space-y-3 mb-10">
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#1d352a]">
              Precision print engineering, running locally in your browser.
            </h2>
            <p className="text-base text-[#52685d] leading-relaxed">
              Every core tool inside Prepress Studio renders real physical paper geometry, binding clearances, and true millimeter scale without uploading your documents.
            </p>
          </div>

          <div className="showcase-grid grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="showcase-card-reveal">
              <MetallicCard variant="pearl" className="p-7 h-full flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="size-11 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] text-[#16a34a] flex items-center justify-center">
                      <BookOpen className="size-5" />
                    </div>
                    <span className="font-measure text-xs text-[#52685d]">BOOK VIEW</span>
                  </div>
                  <h3 className="font-display text-2xl font-extrabold tracking-tight text-[#1d352a]">
                    3D Bound Book & Facing Spreads
                  </h3>
                  <p className="text-sm text-[#4a6156] leading-relaxed">
                    Flip through facing odd and even pages like a finished printed book. Inspect spiral coils, soft-bind glue curves, hard-bind cover overhangs, and duplex spine mirroring before printing.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#dce7d8] flex items-center justify-between text-xs font-measure text-[#15803d]">
                  <span>Single & Spread Flip</span>
                  <span>8 Binding Profiles</span>
                </div>
              </MetallicCard>
            </div>

            <div className="showcase-card-reveal">
              <MetallicCard variant="mint-glass" className="p-7 h-full flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="size-11 rounded-xl bg-[#16a34a] text-white flex items-center justify-center shadow-xs">
                      <Move3d className="size-5" />
                    </div>
                    <span className="font-measure text-xs text-[#15803d]">3D REAL SCALE</span>
                  </div>
                  <h3 className="font-display text-2xl font-extrabold tracking-tight text-[#1d352a]">
                    WebGL 3D Desk & 1:1 Scale Caliper
                  </h3>
                  <p className="text-sm text-[#3f594b] leading-relaxed">
                    No unreliable WebXR AR. Inspect your real document mapped onto a sunlit 3D sheet beside a PBR metallic pen (145 mm), EMV chip card (85.6 mm), and smartphone, or calibrate your screen 1:1.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#bbf7d0] flex items-center justify-between text-xs font-measure text-[#15803d]">
                  <span>Three.js PBR Scene</span>
                  <span>±0.2 mm Caliper</span>
                </div>
              </MetallicCard>
            </div>

            <div className="showcase-card-reveal">
              <MetallicCard variant="peach-glass" className="p-7 h-full flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="size-11 rounded-xl bg-[#f97316] text-white flex items-center justify-center shadow-xs">
                      <Scissors className="size-5" />
                    </div>
                    <span className="font-measure text-xs text-[#c2410c]">PHOTO LAB</span>
                  </div>
                  <h3 className="font-display text-2xl font-extrabold tracking-tight text-[#1d352a]">
                    Photo Lab 300 DPI & Print Shop Card
                  </h3>
                  <p className="text-sm text-[#6b4228] leading-relaxed">
                    Preview exact aspect-ratio edge crops across 4×6, 5×7, 8×10, and Passport sizes, export 8-up 4×6 passport sheets, remove blank pages, and copy a counter instruction card.
                  </p>
                </div>
                <div className="pt-4 border-t border-[#fed7aa] flex items-center justify-between text-xs font-measure text-[#c2410c]">
                  <span>Frontier / Noritsu Ready</span>
                  <span>Live Cost Estimator</span>
                </div>
              </MetallicCard>
            </div>
          </div>
        </section>

        {/* CLEAN WHITE ECO-IMPACT & GREEN COINS SECTION (Zero Background Shades) */}
        <section id="eco-coins" className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-20">
          <div className="rounded-3xl bg-white border border-[#dce7d8] p-7 sm:p-11">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-5">
                <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#cde5d0] pl-2 pr-4 py-1 text-xs font-bold text-[#15803d]">
                  <GoldCoin3D size={22} />
                  <span>Green Coins Rewards & Paper Saved</span>
                </div>

                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#1d352a]">
                  Every misprint caught earns Green Coins and saves real trees.
                </h2>

                <p className="text-sm sm:text-base text-[#52685d] leading-relaxed">
                  Checking margins, spiral gutters, and accidental blank pages before hitting Print prevents wasted paper and print-shop fees. Redeem 30 coins anytime for extra studio runs, or watch a quick 5-second sponsor spot.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="button"
                    size="lg"
                    onClick={openEcoModal}
                    className="h-11 px-5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-bold gap-2 pressable"
                  >
                    <GoldCoin3D size={20} />
                    <span>Open Green Coins Ledger</span>
                  </Button>
                  <Link
                    href="/pricing"
                    className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-white hover:bg-[#fff5eb] border border-[#fdba74] text-sm font-bold text-[#c2410c] transition-colors"
                  >
                    <Sparkles className="size-4" />
                    <span>View Upgrade Plans</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-2 gap-4">
                <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 flex items-center gap-4">
                  <div className="w-16 h-16 flex items-center justify-center shrink-0">
                    <GoldCoin3D size={46} />
                  </div>
                  <div>
                    <div className="font-measure text-3xl font-bold text-[#15803d]">
                      {hydrated ? usage.greenCoins : 45}
                    </div>
                    <div className="text-xs font-semibold text-[#52685d]">Available Coins</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 flex items-center gap-4">
                  <div className="w-16 h-16 flex items-center justify-center shrink-0">
                    <SaveTrees3D size={58} />
                  </div>
                  <div>
                    <div className="font-measure text-3xl font-bold text-[#1d352a]">
                      {hydrated ? formatTreesSaved(usage.totalSheetsSaved) : "0.000"}
                    </div>
                    <div className="text-xs font-semibold text-[#52685d]">Trees Preserved</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 flex items-center gap-4">
                  <div className="w-16 h-16 flex items-center justify-center shrink-0">
                    <CarbonEmission3D size={58} />
                  </div>
                  <div>
                    <div className="font-measure text-2xl font-bold text-[#1d352a]">
                      {hydrated ? usage.totalCo2SavedGrams : 0} g
                    </div>
                    <div className="text-xs font-semibold text-[#52685d]">CO2 Avoided</div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 flex items-center gap-4">
                  <div className="w-16 h-16 flex items-center justify-center shrink-0">
                    <Droplet3D size={44} />
                  </div>
                  <div>
                    <div className="font-measure text-2xl font-bold text-[#1d352a]">
                      {hydrated ? usage.totalWaterSavedLiters : 0} L
                    </div>
                    <div className="text-xs font-semibold text-[#52685d]">Pulp Water Saved</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* PRINT STANDARDS ANATOMY & GUIDE */}
        <section id="standards" className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-6">
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] leading-[1.08] text-[#1d352a]">
                Built-in print standards, so you never guess millimeters.
              </h2>
              <p className="text-sm sm:text-base text-[#52685d] leading-relaxed">
                Starts unbound by default and unlocks 9 printer profiles (including custom mm inputs), 8 binding standards, 8 one-click presets, and live print-shop cost estimation inside Studio.
              </p>

              <div className="sheet-card rounded-2xl p-5 bg-white">
                <div className="flex items-center justify-between font-measure text-[11px] text-[#52685d] mb-3">
                  <span>Sheet Failure Map</span>
                  <span>ISO A4 · 210 × 297 mm</span>
                </div>
                <svg
                  viewBox="0 0 320 230"
                  className="w-full h-auto"
                  role="img"
                  aria-label="Diagram of physical printer danger zones on an A4 sheet"
                >
                  <rect
                    x="18"
                    y="12"
                    width="156"
                    height="206"
                    rx="2"
                    fill="#fafcf9"
                    stroke="#16a34a"
                    strokeWidth="1.5"
                  />
                  <rect x="18" y="12" width="22" height="206" fill="#f97316" fillOpacity="0.2" />
                  <line
                    x1="40"
                    y1="12"
                    x2="40"
                    y2="218"
                    stroke="#ea580c"
                    strokeWidth="1.2"
                    strokeDasharray="3 2"
                  />
                  <rect x="18" y="198" width="156" height="20" fill="#f97316" fillOpacity="0.24" />
                  <line
                    x1="18"
                    y1="198"
                    x2="174"
                    y2="198"
                    stroke="#ea580c"
                    strokeWidth="1.2"
                    strokeDasharray="3 2"
                  />
                  <rect
                    x="44"
                    y="24"
                    width="118"
                    height="168"
                    fill="#dcfce7"
                    fillOpacity="0.55"
                    stroke="#16a34a"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                  <text
                    x="103"
                    y="110"
                    textAnchor="middle"
                    fill="#15803d"
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="var(--font-measure), monospace"
                  >
                    SAFE ZONE
                  </text>
                  <line x1="29" y1="54" x2="190" y2="54" stroke="#52685d" strokeWidth="1" />
                  <circle cx="29" cy="54" r="2.5" fill="#ea580c" />
                  <text x="196" y="51" fill="#1d352a" fontSize="10" fontWeight="700">
                    15–26 mm Spine
                  </text>
                  <text x="196" y="64" fill="#52685d" fontSize="9">
                    Spiral holes & glue curve
                  </text>
                  <line x1="162" y1="120" x2="190" y2="120" stroke="#52685d" strokeWidth="1" />
                  <circle cx="162" cy="120" r="2.5" fill="#16a34a" />
                  <text x="196" y="117" fill="#1d352a" fontSize="10" fontWeight="700">
                    5 mm Edge Guard
                  </text>
                  <text x="196" y="130" fill="#52685d" fontSize="9">
                    Non-printable tray border
                  </text>
                  <line x1="118" y1="208" x2="190" y2="208" stroke="#52685d" strokeWidth="1" />
                  <circle cx="118" cy="208" r="2.5" fill="#ea580c" />
                  <text x="196" y="205" fill="#1d352a" fontSize="10" fontWeight="700">
                    12.7 mm Roller Band
                  </text>
                  <text x="196" y="218" fill="#52685d" fontSize="9">
                    Clips bottom page numbers
                  </text>
                </svg>
              </div>
            </div>

            <div className="lg:col-span-7 sheet-card rounded-2xl p-6 sm:p-7">
              <Accordion defaultValue={["q1"]} className="w-full">
                <AccordionItem value="q1">
                  <AccordionTrigger className="text-base font-bold text-[#1d352a]">
                    Why do bottom page numbers disappear on home and campus printers?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#52685d] leading-relaxed">
                    Consumer inkjets (HP DeskJet, Canon PIXMA, Epson EcoTank) hold the trailing bottom{" "}
                    <span className="font-measure text-[#1d352a]">12.7 mm</span>{" "}
                    under feed rollers while finishing a sheet. Any footer inside that strip cannot receive ink.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="q2">
                  <AccordionTrigger className="text-base font-bold text-[#1d352a]">
                    How does Prepress handle double-sided spiral or soft-bound books?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#52685d] leading-relaxed">
                    In Double-Sided mode, odd pages bind on the left and even pages bind on the right. Prepress checks alternating margins on every single page, previews the facing spread in{" "}
                    <span className="font-measure text-[#1d352a]">3D Bound Book</span>{" "}
                    view, and mirrors content shifts automatically when exporting your corrected PDF.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="q3">
                  <AccordionTrigger className="text-base font-bold text-[#1d352a]">
                    What happens when I upload a file on the Home page?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#52685d] leading-relaxed">
                    Your file stays strictly in browser RAM and opens directly inside the dedicated{" "}
                    <span className="font-measure text-[#1d352a]">/studio</span>{" "}
                    workspace with page-by-page thumbnails, presets, live cost estimator, and print-shop counter instructions.
                  </AccordionContent>
                </AccordionItem>
                <AccordionItem value="q4">
                  <AccordionTrigger className="text-base font-bold text-[#1d352a]">
                    Can I use Prepress without paying a subscription?
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#52685d] leading-relaxed">
                    Yes. Every visitor gets 3 free daily runs, earns Green Coins for every check, and can unlock extra runs by redeeming 30 coins or watching a 5-second sponsor spot.
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          </div>
        </section>

        {/* BRIGHT LIGHT-GREEN & ORANGE UPGRADE BAND */}
        <section className="max-w-[1360px] mx-auto px-5 sm:px-8 pb-20">
          <MetallicCard variant="mint-glass" className="p-8 sm:p-11">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-8 space-y-3">
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#1d352a]">
                  Ready for unlimited runs, 8-up passport sheets, and commercial bleed?
                </h2>
                <p className="text-sm sm:text-base text-[#4a6156] max-w-2xl">
                  Explore our Starter, Student & Creator, and Print Shop Pro tiers with instant Dodo Payments checkout and zero server file retention.
                </p>
                <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-[#15803d]">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="size-3.5" /> 3 Free Runs Daily
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="size-3.5" /> Redeem Green Coins or Watch Ad
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="size-3.5" /> Powered by Dodo Payments
                  </span>
                </div>
              </div>
              <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
                <Link
                  href="/pricing"
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-bold text-sm transition-transform active:scale-95 shadow-sm"
                >
                  <span>View Upgrade Page</span>
                  <ArrowRight className="size-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => void loadSampleReport(true)}
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-white hover:bg-[#fff5eb] border border-[#fdba74] text-[#c2410c] font-bold text-sm transition-colors cursor-pointer"
                >
                  <Layers className="size-4 text-[#f97316]" />
                  <span>Launch Studio with Sample</span>
                </button>
              </div>
            </div>
          </MetallicCard>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
