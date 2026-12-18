"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileCheck2,
  FileText,
  Info,
  Layers,
  Move3d,
  Printer,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import {
  BINDING_PROFILES,
  buildPrintShopInstructions,
  computePrintEconomics,
  getBindingSpec,
  getPaperSpec,
  getPrinterSpec,
  PAPER_SIZES,
  PRINTER_PROFILES,
  USE_CASE_PRESETS,
} from "@/lib/print-standards";
import { usePrepress } from "@/context/prepress-context";
import { SiteFooter, SiteHeader } from "./site-shell";
import { GoldCoin3D, PrepressLogo } from "./brand-assets";
import { PageInspector } from "./page-inspector";
import { BoundBook3D } from "./bound-book-3d";
import { RealSizeStudio } from "./real-size-studio";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function StudioWorkbench() {
  const {
    settings,
    report,
    isAnalyzing,
    isFixing,
    fixResult,
    errorMsg,
    usage,
    activePresetId,
    updateSettings,
    updateOverlays,
    applyPreset,
    handleFileIncoming,
    loadSampleReport,
    loadSamplePhoto,
    clearFile,
    handleAutoFix,
    handleDownloadTextReport,
    saveCalibration,
    openEcoModal,
    showToast,
  } = usePrepress();

  const [activePageIdx, setActivePageIdx] = useState(0);
  const [centerTab, setCenterTab] = useState("simulator");
  const [copiedCard, setCopiedCard] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filteredPaperSizes = PAPER_SIZES.filter((p) => p.category === settings.mode);
  const currentPaper = getPaperSpec(settings.paperSizeId);
  const currentPrinter = getPrinterSpec(settings.printerProfileId);
  const currentBinding = getBindingSpec(settings.bindingId);

  const safeIdx = report ? Math.min(activePageIdx, Math.max(0, report.pages.length - 1)) : 0;
  const activePage = report?.pages[safeIdx];

  const economics = useMemo(() => {
    if (!report) return null;
    return computePrintEconomics(report.totalPages, report.blankPages.length, settings);
  }, [report, settings]);

  const printShopCardText = useMemo(() => {
    if (!report) return "";
    return buildPrintShopInstructions(
      report.fileName,
      report.totalPages,
      report.blankPages.length,
      settings
    );
  }, [report, settings]);

  // Dynamic money & paper saving tips reacting to real settings
  const savingsTips = useMemo(() => {
    if (!report || !economics) return [];
    const tips: string[] = [];
    if (report.blankPages.length > 0) {
      const rate =
        settings.colorMode === "bw" ? settings.bwCostPerPage : settings.colorCostPerPage;
      tips.push(
        `Removing ${report.blankPages.length} blank page(s) saves ${report.blankPages.length * settings.copies} sheet(s) (${economics.symbol}${report.blankPages.length * rate * settings.copies}).`
      );
    }
    if (settings.duplexMode === "single" && report.totalPages >= 4) {
      const savedSheets =
        (report.totalPages - Math.ceil(report.totalPages / 2)) * settings.copies;
      tips.push(
        `Switching to Double-sided (long edge) cuts physical paper by ${savedSheets} sheet(s).`
      );
    }
    if (settings.colorMode === "color" && report.totalPages >= 3) {
      const diff =
        (settings.colorCostPerPage - settings.bwCostPerPage) *
        economics.effectivePages *
        settings.copies;
      if (diff > 0) {
        tips.push(
          `Printing text pages in B&W instead of Color saves up to ${economics.symbol}${diff}.`
        );
      }
    }
    if (settings.scaleMode === "fill") {
      tips.push(
        "Fill / crop mode enlarges content past trim boundaries. Switch to Actual 100% or Fit if borders are critical."
      );
    }
    if (report.dangerPagesCount > 0) {
      tips.push(
        `Test-print only the ${report.dangerPagesCount} danger page(s) first or run Auto-Fix before printing all ${settings.copies} copy set(s).`
      );
    }
    if (tips.length === 0) {
      tips.push("Your current setup is paper-efficient and ready for final printing.");
    }
    return tips;
  }, [report, economics, settings]);

  const handleCopyInstructions = async () => {
    try {
      await navigator.clipboard.writeText(printShopCardText);
      setCopiedCard(true);
      showToast("Print shop instructions copied to clipboard.");
      setTimeout(() => setCopiedCard(false), 2200);
    } catch {
      showToast("Could not copy automatically. Select text inside the card.");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f6f0] text-[#0f1f18]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setActivePageIdx(0);
            void handleFileIncoming(f, false);
          }
          e.target.value = "";
        }}
      />

      <SiteHeader />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Top Studio Breadcrumb + File Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#4e5d55] hover:text-[#0f1f18] transition-colors"
            >
              <ArrowLeft className="size-4" />
              <span>Home</span>
            </Link>
            <span className="h-4 w-px bg-[#cdd5c7]" aria-hidden="true" />
            <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#0f1f18]">
              Preflight Studio
            </h1>
            {report && (
              <span className="hidden md:inline-flex items-center gap-1.5 font-measure text-xs bg-white border border-[#dde3d7] px-2.5 py-1 rounded-lg text-[#0f1f18]">
                <FileCheck2 className="size-3.5 text-[#15803d]" />
                {report.fileName} · {report.totalPages}p · {report.detectedSourceSizeLabel}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white font-semibold gap-1.5 pressable"
            >
              <Upload className="size-3.5" />
              <span>{report ? "Load another file" : "Choose PDF / DOCX / Photo"}</span>
            </Button>
            {report && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFile}
                className="rounded-lg gap-1.5 text-[#526058]"
              >
                <Trash2 className="size-3.5" />
                <span>Clear</span>
              </Button>
            )}
          </div>
        </div>

        {/* Empty State Dropzone when visiting /studio directly without a file */}
        {!report && (
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFileIncoming(f, false);
            }}
            className="sheet-elevated rounded-3xl border-2 border-dashed border-[#c7d3c4] p-10 sm:p-16 text-center space-y-5 max-w-3xl mx-auto my-8"
          >
            <div className="mx-auto flex justify-center">
              <PrepressLogo size={64} />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0f1f18]">
                {isAnalyzing ? "Analyzing every page locally..." : "Drop your PDF, Word (.docx), or Photo here"}
              </h2>
              <p className="text-sm text-[#4e5d55] max-w-md mx-auto">
                100% browser-private inspection. Starts unbound by default with 9 printer profiles, 8 binding types, 3D bound book, and WebGL 3D desk.
              </p>
            </div>
            {errorMsg && (
              <div className="rounded-lg bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs text-[#991b1b] inline-flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                size="lg"
                disabled={isAnalyzing}
                onClick={() => fileInputRef.current?.click()}
                className="h-12 px-6 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white font-bold gap-2 pressable"
              >
                <Upload className="size-4" />
                <span>Choose File from Device</span>
              </Button>
              <Button
                size="lg"
                variant="outline"
                disabled={isAnalyzing}
                onClick={() => void loadSampleReport(false)}
                className="h-12 px-5 rounded-xl border-[#15803d]/40 text-[#14532d] hover:bg-[#e9f5ec] font-semibold"
              >
                Load 6-Page Sample Report
              </Button>
              <Button
                size="lg"
                variant="outline"
                disabled={isAnalyzing}
                onClick={() => void loadSamplePhoto(false)}
                className="h-12 px-5 rounded-xl border-[#ea580c]/40 text-[#9a3412] hover:bg-[#fff4eb] font-semibold"
              >
                Load 16:9 Photo Lab Sample
              </Button>
            </div>
          </div>
        )}

        {/* ACTIVE FULL WORKBENCH */}
        {report && activePage && economics && (
          <>
            {/* 1. ONE-CLICK USE-CASE PRESETS STRIP */}
            <div className="sheet-card rounded-2xl px-4 py-3 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-[#4e5d55] mr-1 flex items-center gap-1.5">
                <SlidersHorizontal className="size-3.5 text-[#15803d]" />
                Presets:
              </span>
              {USE_CASE_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    title={preset.subtitle}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer pressable ${
                      isSelected
                        ? "bg-[#16a34a] text-white shadow-xs"
                        : "bg-[#eef4eb] text-[#284436] hover:bg-[#dff0df]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* 2. 6-CARD PRINT READINESS SUMMARY BAR */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="sheet-card rounded-xl p-3.5">
                <div className="text-[11px] font-medium text-[#526058]">Print score</div>
                <div
                  className={`font-measure text-2xl font-bold mt-0.5 ${
                    report.score >= 85
                      ? "text-[#15803d]"
                      : report.score >= 58
                        ? "text-[#ea580c]"
                        : "text-[#c81e1e]"
                  }`}
                >
                  {report.score}/100
                </div>
                <div className="text-[11px] text-[#4e5d55] truncate">
                  {report.verdict === "print-proof"
                    ? "Ready to print"
                    : report.verdict === "needs-attention"
                      ? "Print with care"
                      : "Fix before printing"}
                </div>
              </div>

              <div className="sheet-card rounded-xl p-3.5">
                <div className="text-[11px] font-medium text-[#526058]">Pages</div>
                <div className="font-measure text-2xl font-bold text-[#0f1f18] mt-0.5">
                  {economics.effectivePages}
                </div>
                <div className="text-[11px] text-[#4e5d55]">
                  {economics.selectedCount} selected × {settings.copies} copy
                </div>
              </div>

              <div className="sheet-card rounded-xl p-3.5">
                <div className="text-[11px] font-medium text-[#526058]">Physical sheets</div>
                <div className="font-measure text-2xl font-bold text-[#0f1f18] mt-0.5">
                  {economics.totalSheets}
                </div>
                <div className="text-[11px] text-[#4e5d55]">
                  {settings.duplexMode === "single" ? "Single-sided" : "Double-sided"}
                </div>
              </div>

              <div className="sheet-card rounded-xl p-3.5">
                <div className="text-[11px] font-medium text-[#526058]">Scale</div>
                <div className="font-measure text-2xl font-bold text-[#0f1f18] mt-0.5">
                  {report.effectiveScalePercent}%
                </div>
                <div className="text-[11px] text-[#4e5d55] capitalize">
                  {settings.scaleMode} on {currentPaper.shortName}
                </div>
              </div>

              <div className="sheet-card rounded-xl p-3.5">
                <div className="text-[11px] font-medium text-[#526058]">Danger pages</div>
                <div
                  className={`font-measure text-2xl font-bold mt-0.5 ${
                    report.dangerPagesCount > 0 ? "text-[#c81e1e]" : "text-[#15803d]"
                  }`}
                >
                  {report.dangerPagesCount}
                </div>
                <div className="text-[11px] text-[#4e5d55]">
                  {report.warnPagesCount} warn · {report.blankPages.length} blank
                </div>
              </div>

              <div className="sheet-card rounded-xl p-3.5">
                <div className="text-[11px] font-medium text-[#526058]">Est. print cost</div>
                <div className="font-measure text-2xl font-bold text-[#15803d] mt-0.5">
                  {economics.formattedCost}
                </div>
                <div className="text-[11px] text-[#4e5d55]">
                  {settings.bindingId === "none" ? "Sheets only" : "Incl. binding"}
                </div>
              </div>
            </div>

            {/* 3. MAIN 3-COLUMN WORKSPACE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* LEFT COLUMN: 4 COLLAPSIBLE PRO CONTROL ACCORDIONS (3 cols) */}
              <div className="lg:col-span-3 space-y-3">
                <div className="sheet-card rounded-2xl px-4 py-2">
                  <Accordion
                    defaultValue={["printer-paper", "binding"]}
                    className="w-full"
                  >
                    {/* ACCORDION 1: PRINTER & PAPER */}
                    <AccordionItem value="printer-paper">
                      <AccordionTrigger className="text-sm font-bold text-[#0f1f18]">
                        <span className="inline-flex items-center gap-2">
                          <Printer className="size-4 text-[#15803d]" />
                          Printer & paper
                        </span>
                      </AccordionTrigger>
                      <AccordionContent className="space-y-3.5 pt-2 pb-4">
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-[#28362e] block">
                            Printer profile
                          </span>
                          <Select
                            value={settings.printerProfileId}
                            onValueChange={(v) => {
                              if (v) updateSettings({ printerProfileId: v });
                            }}
                          >
                            <SelectTrigger className="w-full bg-white">
                              <SelectValue>{currentPrinter.shortName}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {PRINTER_PROFILES.map((pr) => (
                                <SelectItem key={pr.id} value={pr.id}>
                                  {pr.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <p className="text-[11px] text-[#526058]">{currentPrinter.notes}</p>
                        </div>

                        {/* Custom Margins Inputs */}
                        {settings.printerProfileId === "custom" && (
                          <div className="rounded-lg bg-[#fbfcf8] border border-[#dde3d7] p-2.5 space-y-2">
                            <div className="text-[11px] font-semibold text-[#0f1f18]">
                              Non-printable margins (mm)
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {(["top", "right", "bottom", "left"] as const).map((side) => (
                                <label key={side} className="text-[10px] font-measure text-[#4e5d55] uppercase">
                                  {side}
                                  <input
                                    type="number"
                                    min={0}
                                    max={30}
                                    step={0.5}
                                    value={settings.customMarginsMm[side]}
                                    onChange={(e) =>
                                      updateSettings({
                                        customMarginsMm: {
                                          ...settings.customMarginsMm,
                                          [side]: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                                        },
                                      })
                                    }
                                    className="mt-0.5 w-full h-7 rounded border border-[#cdd5c7] bg-white px-2 text-xs text-[#0f1f18]"
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Paper Size */}
                        <div className="space-y-1.5">
                          <span className="text-xs font-semibold text-[#28362e] block">
                            {settings.mode === "photo" ? "Photo lab size" : "Paper size"}
                          </span>
                          <Select
                            value={settings.paperSizeId}
                            onValueChange={(v) => {
                              if (v) updateSettings({ paperSizeId: v });
                            }}
                          >
                            <SelectTrigger className="w-full bg-white">
                              <SelectValue>{currentPaper.name}</SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {filteredPaperSizes.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Orientation */}
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-[#28362e] block">
                            Orientation
                          </span>
                          <div className="grid grid-cols-2 gap-1 bg-[#eceee6] p-1 rounded-lg">
                            {(["portrait", "landscape"] as const).map((ori) => (
                              <button
                                key={ori}
                                type="button"
                                onClick={() => updateSettings({ orientation: ori })}
                                className={`py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                                  settings.orientation === ori
                                    ? "bg-white text-[#0f1f18] shadow-xs"
                                    : "text-[#4e5d55]"
                                }`}
                              >
                                {ori}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Scale Mode */}
                        {settings.mode === "document" && (
                          <div className="space-y-1">
                            <span className="text-xs font-semibold text-[#28362e] block">
                              Scale mode
                            </span>
                            <div className="grid grid-cols-3 gap-1 bg-[#eceee6] p-1 rounded-lg">
                              {(
                                [
                                  { id: "actual", label: "100%" },
                                  { id: "fit", label: "Fit" },
                                  { id: "fill", label: "Fill" },
                                ] as const
                              ).map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => updateSettings({ scaleMode: m.id })}
                                  className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                                    settings.scaleMode === m.id
                                      ? "bg-white text-[#0f1f18] shadow-xs"
                                      : "text-[#4e5d55]"
                                  }`}
                                >
                                  {m.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Photo Fit Mode */}
                        {settings.mode === "photo" && (
                          <div className="space-y-1">
                            <span className="text-xs font-semibold text-[#28362e] block">
                              Photo lab crop mode
                            </span>
                            <div className="grid grid-cols-2 gap-1 bg-[#eceee6] p-1 rounded-lg">
                              <button
                                type="button"
                                onClick={() => updateSettings({ photoFitMode: "fill-crop" })}
                                className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                                  settings.photoFitMode === "fill-crop"
                                    ? "bg-white text-[#0f1f18] shadow-xs"
                                    : "text-[#4e5d55]"
                                }`}
                              >
                                Fill / Crop
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSettings({ photoFitMode: "fit-border" })}
                                className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                                  settings.photoFitMode === "fit-border"
                                    ? "bg-white text-[#0f1f18] shadow-xs"
                                    : "text-[#4e5d55]"
                                }`}
                              >
                                White Border
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Color */}
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-[#28362e] block">Color</span>
                          <div className="grid grid-cols-2 gap-1 bg-[#eceee6] p-1 rounded-lg">
                            {(["color", "bw"] as const).map((c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => updateSettings({ colorMode: c })}
                                className={`py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                                  settings.colorMode === c
                                    ? "bg-white text-[#0f1f18] shadow-xs"
                                    : "text-[#4e5d55]"
                                }`}
                              >
                                {c === "color" ? "Color" : "B&W"}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Sides */}
                        {settings.mode === "document" && (
                          <div className="space-y-1">
                            <span className="text-xs font-semibold text-[#28362e] block">
                              Sides
                            </span>
                            <div className="grid grid-cols-3 gap-1 bg-[#eceee6] p-1 rounded-lg">
                              {(
                                [
                                  { id: "single", label: "Single" },
                                  { id: "duplex-long", label: "2-Side L" },
                                  { id: "duplex-short", label: "2-Side S" },
                                ] as const
                              ).map((s) => (
                                <button
                                  key={s.id}
                                  type="button"
                                  onClick={() => updateSettings({ duplexMode: s.id })}
                                  className={`py-1.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                                    settings.duplexMode === s.id
                                      ? "bg-white text-[#0f1f18] shadow-xs"
                                      : "text-[#4e5d55]"
                                  }`}
                                >
                                  {s.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </AccordionContent>
                    </AccordionItem>

                    {/* ACCORDION 2: BINDING & FINISHING */}
                    {settings.mode === "document" && (
                      <AccordionItem value="binding">
                        <AccordionTrigger className="text-sm font-bold text-[#0f1f18]">
                          <span className="inline-flex items-center gap-2">
                            <BookOpen className="size-4 text-[#ea580c]" />
                            Binding ({currentBinding.shortName})
                          </span>
                        </AccordionTrigger>
                        <AccordionContent className="space-y-3.5 pt-2 pb-4">
                          <div className="space-y-1.5">
                            <span className="text-xs font-semibold text-[#28362e] block">
                              Binding type
                            </span>
                            <Select
                              value={settings.bindingId}
                              onValueChange={(v) => {
                                if (v) updateSettings({ bindingId: v });
                              }}
                            >
                              <SelectTrigger className="w-full bg-white">
                                <SelectValue>{currentBinding.shortName}</SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {BINDING_PROFILES.map((b) => (
                                  <SelectItem key={b.id} value={b.id}>
                                    {b.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          {settings.bindingId !== "none" && (
                            <>
                              <div className="space-y-1">
                                <span className="text-xs font-semibold text-[#28362e] block">
                                  Binding side
                                </span>
                                <div className="grid grid-cols-3 gap-1 bg-[#eceee6] p-1 rounded-lg">
                                  {(["left", "top", "right"] as const).map((side) => (
                                    <button
                                      key={side}
                                      type="button"
                                      onClick={() => updateSettings({ bindingSide: side })}
                                      className={`py-1.5 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                                        settings.bindingSide === side
                                          ? "bg-white text-[#0f1f18] shadow-xs"
                                          : "text-[#4e5d55]"
                                      }`}
                                    >
                                      {side}
                                    </button>
                                  ))}
                                </div>
                                <p className="text-[11px] text-[#526058]">
                                  {settings.duplexMode === "single"
                                    ? "Single-side: every page binds on the same edge."
                                    : "Double-side: even pages alternate to the opposite edge."}
                                </p>
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex justify-between text-xs font-medium text-[#28362e]">
                                  <span>Binding safety margin</span>
                                  <span className="font-measure font-semibold text-[#ea580c]">
                                    {settings.bindingMarginMm} mm
                                  </span>
                                </div>
                                <Slider
                                  aria-label="Binding safety margin in mm"
                                  min={6}
                                  max={30}
                                  step={1}
                                  value={[settings.bindingMarginMm]}
                                  onValueChange={(v) =>
                                    updateSettings({ bindingMarginMm: Array.isArray(v) ? v[0] : v })
                                  }
                                />
                              </div>

                              {/* Spiral-only hole geometry controls */}
                              {settings.bindingId === "spiral" && (
                                <div className="rounded-lg bg-[#fff7f0] border border-[#f5d0b5] p-3 space-y-3">
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[11px] font-medium text-[#7c2d12]">
                                      <span>Hole centre from edge</span>
                                      <span className="font-measure">{settings.spiralHoleDistMm} mm</span>
                                    </div>
                                    <Slider
                                      aria-label="Spiral hole centre distance"
                                      min={4}
                                      max={16}
                                      step={0.5}
                                      value={[settings.spiralHoleDistMm]}
                                      onValueChange={(v) =>
                                        updateSettings({
                                          spiralHoleDistMm: Array.isArray(v) ? v[0] : v,
                                        })
                                      }
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[11px] font-medium text-[#7c2d12]">
                                      <span>Hole diameter</span>
                                      <span className="font-measure">{settings.spiralHoleSizeMm} mm</span>
                                    </div>
                                    <Slider
                                      aria-label="Spiral hole diameter"
                                      min={3}
                                      max={9}
                                      step={0.5}
                                      value={[settings.spiralHoleSizeMm]}
                                      onValueChange={(v) =>
                                        updateSettings({
                                          spiralHoleSizeMm: Array.isArray(v) ? v[0] : v,
                                        })
                                      }
                                    />
                                  </div>
                                </div>
                              )}
                            </>
                          )}

                          <label className="flex items-center justify-between gap-2 text-xs pt-1 cursor-pointer">
                            <span className="font-medium text-[#0f1f18]">
                              Commercial bleed & trim marks
                            </span>
                            <Switch
                              size="sm"
                              checked={settings.includeBleedMarks}
                              onCheckedChange={(checked) =>
                                updateSettings({ includeBleedMarks: checked })
                              }
                            />
                          </label>
                        </AccordionContent>
                      </AccordionItem>
                    )}

                    {/* ACCORDION 3: PAGES, COPIES & COST */}
                    <AccordionItem value="pages-cost">
                      <AccordionTrigger className="text-sm font-bold text-[#0f1f18]">
                        Pages, copies & cost
                      </AccordionTrigger>
                      <AccordionContent className="space-y-3 pt-2 pb-4 text-xs">
                        <div className="space-y-1">
                          <label htmlFor="page-range-in" className="font-semibold text-[#28362e] block">
                            Page range
                          </label>
                          <input
                            id="page-range-in"
                            type="text"
                            placeholder="All (e.g. 1-4, 6)"
                            value={settings.pageRange}
                            onChange={(e) => updateSettings({ pageRange: e.target.value })}
                            className="w-full h-8 rounded-lg border border-[#cdd5c7] bg-white px-2.5 text-xs"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="font-semibold text-[#28362e]">
                            Copies
                            <input
                              type="number"
                              min={1}
                              max={200}
                              value={settings.copies}
                              onChange={(e) =>
                                updateSettings({ copies: Math.max(1, Number(e.target.value) || 1) })
                              }
                              className="mt-1 w-full h-8 rounded-lg border border-[#cdd5c7] bg-white px-2 font-measure"
                            />
                          </label>
                          <div className="space-y-1">
                            <span className="font-semibold text-[#28362e] block">Currency</span>
                            <div className="grid grid-cols-2 gap-1 bg-[#eceee6] p-0.5 rounded-lg h-8">
                              {(["INR", "USD"] as const).map((cur) => (
                                <button
                                  key={cur}
                                  type="button"
                                  onClick={() => updateSettings({ currency: cur })}
                                  className={`rounded-md text-xs font-bold cursor-pointer ${
                                    settings.currency === cur
                                      ? "bg-white text-[#0f1f18]"
                                      : "text-[#4e5d55]"
                                  }`}
                                >
                                  {cur === "INR" ? "₹" : "$"}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          <label className="text-[11px] text-[#4e5d55]">
                            B&W / pg
                            <input
                              type="number"
                              min={0}
                              step={0.5}
                              value={settings.bwCostPerPage}
                              onChange={(e) =>
                                updateSettings({ bwCostPerPage: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className="mt-1 w-full h-8 rounded-lg border border-[#cdd5c7] bg-white px-2 font-measure text-[#0f1f18]"
                            />
                          </label>
                          <label className="text-[11px] text-[#4e5d55]">
                            Color / pg
                            <input
                              type="number"
                              min={0}
                              step={0.5}
                              value={settings.colorCostPerPage}
                              onChange={(e) =>
                                updateSettings({ colorCostPerPage: Math.max(0, Number(e.target.value) || 0) })
                              }
                              className="mt-1 w-full h-8 rounded-lg border border-[#cdd5c7] bg-white px-2 font-measure text-[#0f1f18]"
                            />
                          </label>
                          <label className="text-[11px] text-[#4e5d55]">
                            Binding
                            <input
                              type="number"
                              min={0}
                              step={5}
                              value={settings.bindingCostPerCopy}
                              onChange={(e) =>
                                updateSettings({
                                  bindingCostPerCopy: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="mt-1 w-full h-8 rounded-lg border border-[#cdd5c7] bg-white px-2 font-measure text-[#0f1f18]"
                            />
                          </label>
                        </div>
                      </AccordionContent>
                    </AccordionItem>

                    {/* ACCORDION 4: PREVIEW OVERLAYS (7 TOGGLES) */}
                    <AccordionItem value="overlays">
                      <AccordionTrigger className="text-sm font-bold text-[#0f1f18]">
                        Preview overlays (7)
                      </AccordionTrigger>
                      <AccordionContent className="space-y-2.5 pt-2 pb-4 text-xs">
                        {(
                          [
                            ["showRedZone", "Red non-printable zone"],
                            ["showBindingStrip", "Binding danger strip"],
                            ["showSafeArea", "Green safe area"],
                            ["showHolesStaples", "Spiral holes / staples"],
                            ["showGutterShadow", "Gutter spine shadow"],
                            ["showRulerGuides", "Edge cm ruler guides"],
                            ["removeBlankPages", "Remove blank pages in fix"],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className="flex items-center justify-between gap-2 cursor-pointer text-[#28362e]"
                          >
                            <span>{label}</span>
                            <Switch
                              size="sm"
                              checked={settings.overlays[key]}
                              onCheckedChange={(checked) => updateOverlays({ [key]: checked })}
                            />
                          </label>
                        ))}
                      </AccordionContent>
                    </AccordionItem>
                  </Accordion>
                </div>
              </div>

              {/* CENTER COLUMN: 3 PRO VIEW MODES + BOTTOM PAGE-WISE OVERVIEW STRIP (6 cols) */}
              <div className="lg:col-span-6 space-y-5">
                <Tabs value={centerTab} onValueChange={setCenterTab} className="w-full">
                  <TabsList className="grid w-full grid-cols-3 bg-[#eef4eb] p-1 rounded-xl h-auto gap-1">
                    <TabsTrigger
                      value="simulator"
                      className="rounded-lg py-2.5 text-xs sm:text-sm font-bold data-active:bg-[#16a34a] data-active:text-white data-active:hover:text-white data-active:focus-visible:text-white"
                    >
                      <Layers className="size-4" />
                      <span>Simulator</span>
                    </TabsTrigger>
                    <TabsTrigger
                      value="book"
                      className="rounded-lg py-2.5 text-xs sm:text-sm font-bold data-active:bg-[#16a34a] data-active:text-white data-active:hover:text-white data-active:focus-visible:text-white"
                    >
                      <BookOpen className="size-4" />
                      <span>3D Bound Book</span>
                    </TabsTrigger>
                    <TabsTrigger
                      value="realsize"
                      className="rounded-lg py-2.5 text-xs sm:text-sm font-bold data-active:bg-[#ea580c] data-active:text-white data-active:hover:text-white data-active:focus-visible:text-white"
                    >
                      <Move3d className="size-4" />
                      <span>3D Desk & 1:1</span>
                    </TabsTrigger>
                  </TabsList>

                  <TabsContent value="simulator" className="mt-3">
                    <PageInspector
                      pages={report.pages}
                      settings={settings}
                      isScanning={isAnalyzing}
                      photoMetrics={report.photoMetrics}
                      activePageIdx={safeIdx}
                      onChangePageIdx={setActivePageIdx}
                    />
                  </TabsContent>

                  <TabsContent value="book" className="mt-3">
                    <BoundBook3D
                      pages={report.pages}
                      settings={settings}
                      activePageIdx={safeIdx}
                      onChangePageIdx={setActivePageIdx}
                    />
                  </TabsContent>

                  <TabsContent value="realsize" className="mt-3">
                    <RealSizeStudio
                      page={activePage}
                      settings={settings}
                      calibratedPxPerMm={usage.calibratedPxPerMm}
                      onSaveCalibration={saveCalibration}
                    />
                  </TabsContent>
                </Tabs>

                {/* BOTTOM PAGE-WISE OVERVIEW STRIP ("Every page, checked") */}
                <div className="sheet-card rounded-2xl p-4 sm:p-5 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0f1f18]">
                        Every page, checked
                      </h2>
                      <p className="text-xs text-[#526058]">
                        Tap any page to inspect it. Red = crop or hide risk, amber = tight margin, green = safe, grey = blank.
                      </p>
                    </div>
                    <span className="font-measure text-xs text-[#4e5d55]">
                      Showing {report.pages.length} of {report.totalPages}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                    {report.pages.map((pg, idx) => {
                      const selected = idx === safeIdx;
                      const badgeMap = {
                        danger: "bg-[#fee2e2] text-[#991b1b] border-[#fca5a5]",
                        warn: "bg-[#ffedd5] text-[#9a3412] border-[#fdba74]",
                        safe: "bg-[#dcfce7] text-[#14532d] border-[#86efac]",
                        blank: "bg-[#eceee6] text-[#526058] border-[#cdd5c7]",
                      };
                      return (
                        <button
                          key={pg.pageNumber}
                          type="button"
                          onClick={() => setActivePageIdx(idx)}
                          className={`group rounded-xl p-2 bg-white border-2 text-left transition-all cursor-pointer pressable ${
                            selected
                              ? "border-[#0f1f18] shadow-md"
                              : pg.status === "danger"
                                ? "border-[#fca5a5]/70 hover:border-[#dc2626]"
                                : pg.status === "warn"
                                  ? "border-[#fdba74]/70 hover:border-[#ea580c]"
                                  : "border-[#dde3d7] hover:border-[#15803d]"
                          }`}
                        >
                          <div className="aspect-[210/297] w-full rounded bg-[#f5f6f0] overflow-hidden border border-[#eceee6]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={pg.previewDataUrl}
                              alt={`Thumbnail of page ${pg.pageNumber}`}
                              className={`w-full h-full object-contain ${
                                settings.colorMode === "bw" ? "grayscale" : ""
                              }`}
                            />
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-1">
                            <span className="font-measure text-[11px] font-semibold text-[#0f1f18]">
                              P.{pg.pageNumber}
                            </span>
                            <span
                              className={`font-measure text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border ${badgeMap[pg.status]}`}
                            >
                              {pg.status}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* RIGHT COLUMN: REPORT, AUTO-FIX, PRINT SHOP CARD & SAVINGS (3 cols) */}
              <div className="lg:col-span-3 space-y-4">
                {/* 1. FIX IT & DOWNLOAD */}
                <div className="sheet-card rounded-2xl p-4 sm:p-5 space-y-3">
                  <h2 className="font-display text-sm font-bold text-[#0f1f18]">
                    Fix it & download
                  </h2>
                  <Button
                    size="lg"
                    disabled={isFixing}
                    onClick={() => void handleAutoFix(false)}
                    className="w-full h-11 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white font-bold gap-2 pressable"
                  >
                    <Wand2 className="size-4" />
                    <span>
                      {isFixing
                        ? "Exporting..."
                        : report.fileKind === "image"
                          ? `Download 300 DPI (${currentPaper.shortName})`
                          : "Download Corrected PDF"}
                    </span>
                  </Button>

                  {report.fileKind === "image" &&
                    settings.paperSizeId.startsWith("photo-passport") && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isFixing}
                        onClick={() => void handleAutoFix(true)}
                        className="w-full rounded-lg border-[#15803d]/40 text-[#14532d] hover:bg-[#e9f5ec] font-semibold gap-1.5"
                      >
                        <Download className="size-3.5" />
                        <span>8-Up 4×6 Passport Sheet</span>
                      </Button>
                    )}

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadTextReport}
                    className="w-full rounded-lg gap-1.5"
                  >
                    <FileText className="size-3.5" />
                    <span>Download report (.txt)</span>
                  </Button>

                  {fixResult && (
                    <div className="rounded-xl bg-[#f4fbf6] border border-[#cde6d4] p-3 text-xs space-y-1">
                      <div className="font-bold text-[#14532d] truncate">
                        Saved: {fixResult.fileName}
                      </div>
                      {fixResult.adjustmentsSummary.map((s, i) => (
                        <div key={i} className="text-[#28362e]">
                          • {s}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. PRINT REPORT (with clickable p.N jump!) */}
                <div className="sheet-card rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-[#0f1f18]">Print report</h2>
                    <span className="font-measure text-xs text-[#526058]">
                      {report.issues.length} item(s)
                    </span>
                  </div>

                  <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                    {report.issues.map((issue) => (
                      <div
                        key={issue.id}
                        className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                          issue.severity === "critical"
                            ? "bg-[#fef2f2] border-[#fecaca]"
                            : issue.severity === "warning"
                              ? "bg-[#fff7f0] border-[#f5d0b5]"
                              : issue.severity === "pass"
                                ? "bg-[#f4fbf6] border-[#cde6d4]"
                                : "bg-[#fbfcf8] border-[#dde3d7]"
                        }`}
                      >
                        <div className="flex items-start gap-2 font-bold text-[#0f1f18]">
                          {issue.severity === "critical" ? (
                            <AlertCircle className="size-4 text-[#c81e1e] shrink-0 mt-0.5" />
                          ) : issue.severity === "warning" ? (
                            <AlertTriangle className="size-4 text-[#ea580c] shrink-0 mt-0.5" />
                          ) : issue.severity === "pass" ? (
                            <CheckCircle2 className="size-4 text-[#15803d] shrink-0 mt-0.5" />
                          ) : (
                            <Info className="size-4 text-[#4e5d55] shrink-0 mt-0.5" />
                          )}
                          <span>{issue.title}</span>
                        </div>
                        <p className="text-[#3b4a42] leading-relaxed pl-6">{issue.description}</p>
                        {issue.affectedPages.length > 0 && (
                          <div className="pl-6 flex flex-wrap gap-1 pt-0.5">
                            {issue.affectedPages.slice(0, 6).map((pg) => (
                              <button
                                key={pg}
                                type="button"
                                onClick={() => {
                                  setActivePageIdx(Math.max(0, pg - 1));
                                  setCenterTab("simulator");
                                }}
                                className="px-1.5 py-0.5 rounded bg-white border border-[#cdd5c7] font-measure text-[10px] text-[#0f1f18] hover:border-[#15803d] cursor-pointer"
                              >
                                p.{pg} →
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. SHOW THIS AT THE PRINT SHOP CARD (Bright Sunlit Paper-Glass) */}
                <div className="rounded-2xl bg-gradient-to-br from-[#ecfdf3] via-white to-[#fff5eb] text-[#1d352a] p-4 sm:p-5 space-y-3 border border-[#cde5d0]">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-[#1d352a]">
                      Show this at the print shop
                    </h2>
                    <button
                      type="button"
                      onClick={() => void handleCopyInstructions()}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#16a34a] hover:text-[#15803d] cursor-pointer"
                    >
                      {copiedCard ? <Check className="size-3.5" /> : <ClipboardCopy className="size-3.5" />}
                      <span>{copiedCard ? "Copied" : "Copy"}</span>
                    </button>
                  </div>
                  <pre className="font-measure text-[11px] leading-relaxed text-[#2c4738] whitespace-pre-wrap bg-white rounded-xl p-3 border border-[#dce7d8]">
                    {printShopCardText}
                  </pre>
                </div>

                {/* 4. SAVE PAPER & MONEY + GOLD 3D COIN */}
                <div className="sheet-card rounded-2xl p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-bold text-[#1d352a]">
                      Save paper & money
                    </h2>
                    <button
                      type="button"
                      onClick={openEcoModal}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#15803d] hover:underline cursor-pointer"
                    >
                      <GoldCoin3D size={20} />
                      <span>+{report.ecoImpact.greenCoinsReward}</span>
                    </button>
                  </div>
                  <ul className="space-y-2 text-xs text-[#3b4a42] leading-relaxed">
                    {savingsTips.map((tip, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="mt-1.5 size-1.5 rounded-full bg-[#15803d] shrink-0" />
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
