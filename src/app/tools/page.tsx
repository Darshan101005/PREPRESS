"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Box,
  Contrast,
  Crop,
  Droplets,
  Layers,
  Lock,
  Palette,
  ScanLine,
  Search,
  Sparkles,
  Wrench,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import {
  PREPRESS_TOOLS,
  TOOL_CATEGORIES,
  ToolCategory,
  ToolSlug,
} from "@/lib/tools-catalog";
import { usePrepress } from "@/context/prepress-context";
import { Shimmer } from "@/components/ui/shimmer";

function getToolIcon(slug: ToolSlug) {
  switch (slug) {
    case "rgb-to-cmyk":
      return <Palette className="size-5 text-[#ea580c]" />;
    case "ink-coverage":
      return <Droplets className="size-5 text-[#16a34a]" />;
    case "dpi-checker":
      return <ScanLine className="size-5 text-[#16a34a]" />;
    case "bleed-crop-marks":
      return <Crop className="size-5 text-[#ea580c]" />;
    case "packaging-dieline":
      return <Box className="size-5 text-[#ea580c]" />;
    case "spine-calculator":
      return <BookOpen className="size-5 text-[#16a34a]" />;
    case "booklet-imposition":
      return <Layers className="size-5 text-[#16a34a]" />;
    case "grayscale-k-black":
      return <Contrast className="size-5 text-[#ea580c]" />;
  }
}

export default function ToolsHubPage() {
  const { usage, siteSettings, settingsLoaded } = usePrepress();
  const [category, setCategory] = useState<"All" | ToolCategory>("All");
  const [query, setQuery] = useState("");

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PREPRESS_TOOLS.filter((tool) => {
      const cfg = siteSettings.tools[tool.slug];
      if (cfg && !cfg.visible) return false;
      if (category !== "All" && tool.category !== category) return false;
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.badge.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        tool.highlights.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [category, query, siteSettings.tools]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-5 sm:px-8 py-12 sm:py-16 space-y-10">
        <section className="max-w-3xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#cde5d0] px-3.5 py-1.5 text-xs font-bold text-[#15803d] shadow-xs">
            <Lock className="size-3.5" />
            <span>100% Browser-Local Commercial Prepress Suite</span>
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-[#1d352a]">
            Dedicated Prepress Tools
          </h1>
          <p className="text-sm sm:text-base text-[#52685d] leading-relaxed">
            Run focused commercial print checks and press conversions directly inside your browser, including RGB-to-CMYK soft-proofing, TAC ink heatmaps, packaging dielines, mirror bleed, booklet imposition, and 1:1 book cover templates.
          </p>

          <div className="pt-2 max-w-xl mx-auto">
            <div className="relative">
              <Search className="size-4 text-[#64748b] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="tools-search-input"
                name="tools-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tools (CMYK, TAC, DPI, bleed, packaging, barcode, spine, booklet)..."
                className="w-full h-11 pl-11 pr-4 rounded-full bg-white border border-[#cde0ca] text-sm text-[#1d352a] placeholder:text-[#94a3b8] shadow-2xs focus:outline-none focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/20"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {TOOL_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                    active
                      ? "bg-[#16a34a] text-white shadow-xs"
                      : "bg-white border border-[#dce7d8] text-[#3d5448] hover:border-[#16a34a] hover:text-[#16a34a]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {!settingsLoaded
            ? Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4"
                >
                  <div className="flex justify-between">
                    <Shimmer className="size-11 rounded-xl" />
                    <Shimmer className="h-6 w-20 rounded-full" />
                  </div>
                  <Shimmer className="h-5 w-3/4" />
                  <Shimmer className="h-4 w-full" />
                  <Shimmer className="h-4 w-5/6" />
                </div>
              ))
            : filteredTools.map((tool) => {
            const cfg = siteSettings.tools[tool.slug];
            const locked = Boolean(cfg?.proOnly) && usage.planTier === "free";
            return (
            <Link
              key={tool.slug}
              href={`/tools/${tool.slug}`}
              className="group rounded-2xl bg-white border border-[#dce7d8] hover:border-[#ea580c] p-6 flex flex-col justify-between gap-5 shadow-[0_6px_22px_rgba(29,53,42,0.04)] hover:shadow-[0_18px_36px_-14px_rgba(234,88,12,0.18)] hover:-translate-y-0.5 transition-all"
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="size-11 rounded-xl bg-[#f7faf5] border border-[#e2ece0] flex items-center justify-center group-hover:bg-[#fff7ed] group-hover:border-[#fed7aa] transition-colors">
                    {getToolIcon(tool.slug)}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {locked && (
                      <span className="inline-flex items-center gap-1 font-measure text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
                        <Lock className="size-3" />
                        Pro
                      </span>
                    )}
                    <span className="font-measure text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#f4f8f3] border border-[#dce7d8] text-[#3d5448]">
                      {tool.badge}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-[#16a34a] mb-1">
                    {tool.category}
                  </div>
                  <h2 className="font-display text-lg font-extrabold text-[#1d352a] group-hover:text-[#ea580c] transition-colors leading-snug">
                    {tool.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#52685d] leading-relaxed mt-2">
                    {tool.description}
                  </p>
                </div>

                <ul className="space-y-1.5 pt-1 text-xs text-[#3d5448]">
                  {tool.highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="size-1.5 rounded-full bg-[#16a34a] shrink-0 mt-1.5" />
                      <span className="leading-snug">{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[#edf3eb] flex items-center justify-between gap-2">
                <span className="font-measure text-[11px] text-[#52685d]">
                  {tool.inputs} → <strong className="text-[#1d352a]">{tool.output}</strong>
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#ea580c] shrink-0 group-hover:translate-x-0.5 transition-transform">
                  <span>{locked ? "Upgrade to Unlock" : "Open"}</span>
                  <ArrowRight className="size-3.5" />
                </span>
              </div>
            </Link>
            );
          })}
        </section>

        {filteredTools.length === 0 && (
          <div className="rounded-2xl bg-white border border-[#dce7d8] p-10 text-center space-y-2">
            <Wrench className="size-7 text-[#64748b] mx-auto" />
            <h3 className="font-display text-base font-bold text-[#1d352a]">
              No matching prepress tools found
            </h3>
            <p className="text-xs text-[#52685d]">
              Try searching for CMYK, TAC, DPI, bleed, packaging, barcode, spine, or booklet.
            </p>
          </div>
        )}

        <section className="rounded-3xl bg-white border border-[#cde0ca] p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-2xs">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16a34a]">
              <Sparkles className="size-3.5" />
              <span>Full Multi-View Workbench</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#1d352a]">
              Need 2D Blueprints, 3D Bound Books, 3D Desk Scale, and Auto-Fix together?
            </h2>
            <p className="text-xs sm:text-sm text-[#52685d] leading-relaxed">
              Launch the complete Preflight Studio to inspect PDFs, Word (.docx) files, and Photo Lab images with live CMYK proofs, margin overlays, and one-click fixes.
            </p>
          </div>
          <Link
            href="/studio"
            className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-sm shadow-sm transition-colors shrink-0"
          >
            <span>Open Preflight Studio</span>
            <ArrowRight className="size-4" />
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
