"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  Crop,
  Download,
  Eye,
  FileCheck2,
  FileText,
  Image as ImageIcon,
  Layers,
  Move,
  Move3d,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RotateCcw,
  Ruler,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
} from "lucide-react";
import {
  BINDING_PROFILES,
  BOOK_COVER_COLORS,
  COLOR_SIMULATIONS,
  computePrintEconomics,
  formatDimsPair,
  formatUnit,
  getBindingSpec,
  getPaperSpec,
  getPrinterSpec,
  MeasurementUnit,
  PAPER_SIZES,
  PAPER_STOCKS,
  PassportSheetId,
  PhotoFilter,
  PhotoFinish,
  PRINTER_PROFILES,
  USE_CASE_PRESETS,
} from "@/lib/print-standards";
import {
  getPassportSheetLayouts,
  getSelectedPassportLayout,
  getUnifiedPageStatus,
  validatePrintConfiguration,
} from "@/lib/print-validator";
import { StudioViewTab, usePrepress } from "@/context/prepress-context";
import { SiteFooter, SiteHeader } from "./site-shell";
import { LiquidUploadZone } from "./liquid-upload-zone";
import { GlobalDropCatcher } from "./global-drop-catcher";
import { PageInspector } from "./page-inspector";
import { BoundBook3D } from "./bound-book-3d";
import { RealSizeStudio } from "./real-size-studio";
import { PrintCostCalculator } from "./print-cost-calculator";
import { Button } from "@/components/ui/button";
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
    preferredStudioTab,
    setPreferredStudioTab,
    selectedFixPages,
    toggleFixPage,
    selectFixPreset,
    deletedPages,
    toggleDeletePage,
    restoreAllDeletedPages,
    canUndo,
    undo,
    clearFixResult,
    updateSettings,
    updateOverlays,
    switchStudioMode,
    resetSettings,
    applyPreset,
    handleFileIncoming,
    loadSampleReport,
    loadSamplePhoto,
    clearFile,
    handleAutoFix,
    handleDownloadTextReport,
    saveCalibration,
  } = usePrepress();

  const [activePageIdx, setActivePageIdx] = useState(0);
  const [leftOpen, setLeftOpen] = useState(true);

  const isPhotoMode = settings.mode === "photo";
  const isPassportSize = settings.paperSizeId.startsWith("photo-passport");

  const validation = useMemo(
    () => validatePrintConfiguration(report, settings, deletedPages),
    [report, settings, deletedPages]
  );

  const passportLayouts = useMemo(
    () => getPassportSheetLayouts(settings.paperSizeId),
    [settings.paperSizeId]
  );
  const selectedPassportLayout = useMemo(
    () => getSelectedPassportLayout(settings.paperSizeId, settings.passportSheetId),
    [settings.paperSizeId, settings.passportSheetId]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const tag = el?.tagName;
      if (
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        el?.isContentEditable ||
        el?.getAttribute("role") === "slider"
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        if (canUndo) {
          e.preventDefault();
          undo();
        }
        return;
      }
      if (report && report.pages.length > 1 && !isPhotoMode) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setActivePageIdx((prev) => Math.min(report.pages.length - 1, prev + 1));
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          setActivePageIdx((prev) => Math.max(0, prev - 1));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canUndo, undo, report, isPhotoMode]);

  const activeTab: StudioViewTab =
    (isPhotoMode || Boolean(validation.book3dDisabledReason)) && preferredStudioTab === "book"
      ? "simulator"
      : preferredStudioTab;

  useEffect(() => {
    if ((isPhotoMode || Boolean(validation.book3dDisabledReason)) && preferredStudioTab === "book") {
      setPreferredStudioTab("simulator");
    }
  }, [isPhotoMode, validation.book3dDisabledReason, preferredStudioTab, setPreferredStudioTab]);

  const filteredPaperSizes = PAPER_SIZES.filter((p) => p.category === settings.mode);
  const filteredPaperStocks =
    report?.fileKind === "image" && settings.mode === "document"
      ? PAPER_STOCKS
      : PAPER_STOCKS.filter((s) => s.category === settings.mode);
  const filteredPrinters = useMemo(() => {
    if (settings.mode !== "document") return PRINTER_PROFILES;
    if (settings.paperSizeId === "a3") {
      return PRINTER_PROFILES.filter(
        (pr) =>
          pr.id === "universal-safe" ||
          pr.id === "college-copier" ||
          pr.id === "commercial-offset" ||
          pr.id === "custom"
      );
    }
    return PRINTER_PROFILES.filter((pr) => pr.id !== "photo-minilab");
  }, [settings.mode, settings.paperSizeId]);

  useEffect(() => {
    if (
      settings.mode === "document" &&
      !filteredPrinters.some((pr) => pr.id === settings.printerProfileId)
    ) {
      updateSettings({ printerProfileId: "universal-safe" });
    }
  }, [settings.mode, settings.printerProfileId, filteredPrinters, updateSettings]);
  const modePresets = USE_CASE_PRESETS.filter((p) =>
    isPhotoMode ? p.patch.mode === "photo" : p.patch.mode !== "photo"
  );
  const currentPaper = getPaperSpec(settings.paperSizeId);
  const currentPrinter = getPrinterSpec(settings.printerProfileId);
  const currentBinding = getBindingSpec(settings.bindingId);
  const currentStock =
    filteredPaperStocks.find((s) => s.id === settings.paperStockId) ??
    filteredPaperStocks[0] ??
    PAPER_STOCKS[1];
  const currentSim =
    COLOR_SIMULATIONS.find((c) => c.id === settings.colorSimulation) ?? COLOR_SIMULATIONS[0];

  const safeIdx = report ? Math.min(activePageIdx, Math.max(0, report.pages.length - 1)) : 0;
  const activePage = report?.pages[safeIdx];

  const economics = useMemo(() => {
    if (!report) return null;
    return computePrintEconomics(report.totalPages, report.blankPages, settings, deletedPages);
  }, [report, settings, deletedPages]);

  const unifiedFlaggedCount = useMemo(() => {
    if (!report) return 0;
    return report.pages.filter((p) => {
      if (deletedPages.includes(p.pageNumber)) return false;
      const st = getUnifiedPageStatus(p, report, validation);
      return st.status === "danger" || st.status === "warn";
    }).length;
  }, [report, deletedPages, validation]);

  const selectedFixCount = useMemo(() => {
    if (!report) return 0;
    return selectedFixPages === "all" ? report.totalPages : selectedFixPages.length;
  }, [report, selectedFixPages]);

  const isPageSelectedForFix = (pageNumber: number) =>
    selectedFixPages === "all" || selectedFixPages.includes(pageNumber);

  const viewTabs: { id: StudioViewTab; label: string; icon: React.ReactNode }[] =
    isPhotoMode || Boolean(validation.book3dDisabledReason)
      ? [
          {
            id: "simulator",
            label: isPhotoMode ? "Photo Blueprint" : "2D Blueprint",
            icon: <ScanLine className="size-3.5" />,
          },
          { id: "desk", label: "3D Desk", icon: <Move3d className="size-3.5" /> },
          { id: "ruler", label: "1:1 Ruler", icon: <Ruler className="size-3.5" /> },
          { id: "camera", label: "Camera", icon: <Camera className="size-3.5" /> },
        ]
      : [
          { id: "simulator", label: "2D Blueprint", icon: <ScanLine className="size-3.5" /> },
          { id: "book", label: "3D Book", icon: <BookOpen className="size-3.5" /> },
          { id: "desk", label: "3D Desk", icon: <Move3d className="size-3.5" /> },
          { id: "ruler", label: "1:1 Ruler", icon: <Ruler className="size-3.5" /> },
          { id: "camera", label: "Camera", icon: <Camera className="size-3.5" /> },
        ];

  const showBookCoverSwatches =
    !isPhotoMode &&
    (activeTab === "book" ||
      currentBinding.visualType === "hardbind" ||
      currentBinding.visualType === "softbind");

  const workspaceGridClass = leftOpen
    ? "grid-cols-1 xl:grid-cols-[288px_minmax(0,1fr)]"
    : "grid-cols-1";

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <GlobalDropCatcher
        onDropFile={(f) => {
          setActivePageIdx(0);
          void handleFileIncoming(f, false);
        }}
        title={isPhotoMode ? "Drop your photo to inspect in Photo Lab" : "Drop your file to inspect in Studio"}
        subtitle={
          isPhotoMode
            ? "Supports JPG, PNG, and WebP photos (or drop any PDF / Word .docx)"
            : "Supports PDF, Word (.docx), and Photos (JPG, PNG, WebP)"
        }
        disabled={isAnalyzing}
      />
      <SiteHeader />

      <main className="flex-1 max-w-[1540px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#52685d] hover:text-[#16a34a] transition-colors shrink-0"
            >
              <ArrowLeft className="size-4" />
              <span>Home</span>
            </Link>
            <span className="h-4 w-px bg-[#cde0ca] shrink-0" aria-hidden="true" />
            <h1 className="font-display text-lg sm:text-xl font-extrabold text-[#1d352a] shrink-0">
              {isPhotoMode ? "Photo Lab Studio" : "Document Studio"}
            </h1>

            {report && (
              <span
                title={`${report.fileName} · ${report.detectedSourceSizeLabel}`}
                className="inline-flex items-center gap-1.5 font-measure text-xs bg-white border border-[#dce7d8] px-3 py-1 rounded-full text-[#1d352a] max-w-full sm:max-w-[380px] min-w-0"
              >
                <FileCheck2 className="size-3.5 text-[#16a34a] shrink-0" />
                <span className="truncate min-w-0 flex-1">{report.fileName}</span>
                <span className="text-[#52685d] shrink-0 hidden sm:inline">
                  ·{" "}
                  {report.pages[0]
                    ? formatDimsPair(
                        report.pages[0].widthMm,
                        report.pages[0].heightMm,
                        settings.measurementUnit
                      )
                    : ""}
                </span>
              </span>
            )}
          </div>

          {report && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full bg-[#eef4eb] border border-[#dce7d8] p-1 gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    if (isPhotoMode) {
                      setActivePageIdx(0);
                      switchStudioMode("document");
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                    !isPhotoMode
                      ? "bg-white text-[#15803d] shadow-xs"
                      : "text-[#52685d] hover:text-[#1d352a]"
                  }`}
                >
                  <FileText className="size-3.5" />
                  <span>Document</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isPhotoMode) {
                      setActivePageIdx(0);
                      switchStudioMode("photo");
                    }
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isPhotoMode
                      ? "bg-white text-[#9a3412] shadow-xs"
                      : "text-[#52685d] hover:text-[#1d352a]"
                  }`}
                >
                  <ImageIcon className="size-3.5" />
                  <span>Photo Lab</span>
                </button>
              </div>

              <label
                htmlFor="studio-replace-file"
                className="inline-flex items-center justify-center h-8 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-xs px-4 gap-1.5 shadow-xs pressable cursor-pointer transition-colors"
              >
                <input
                  id="studio-replace-file"
                  name="studio-file"
                  type="file"
                  accept={
                    isPhotoMode
                      ? ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      : ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  }
                  className="sr-only"
                  onClick={(e) => {
                    e.currentTarget.value = "";
                  }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setActivePageIdx(0);
                      void handleFileIncoming(f, false);
                    }
                  }}
                />
                <Upload className="size-3.5" />
                <span>Replace file</span>
              </label>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canUndo}
                onClick={undo}
                title="Undo last change (Ctrl+Z)"
                className="rounded-full gap-1.5 text-[#52685d]"
              >
                <Undo2 className="size-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={resetSettings}
                className="rounded-full gap-1.5 text-[#52685d]"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={clearFile}
                className="rounded-full gap-1.5 text-[#52685d]"
              >
                <Trash2 className="size-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </Button>
            </div>
          )}
        </div>

        {!report && (
          <div className="max-w-2xl mx-auto py-8 sm:py-14 space-y-5">
            <div className="text-center space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1d352a]">
                Open a file in {isPhotoMode ? "Photo Lab Studio" : "Document Studio"}
              </h2>
              <p className="text-sm text-[#52685d] max-w-lg mx-auto">
                {isPhotoMode
                  ? "Everything runs 100% locally in your browser. Choose a JPG, PNG, or WebP photo below, or jump straight into a sample."
                  : "Everything runs 100% locally in your browser. Choose a PDF or Word (.docx) file below, or jump straight into a sample."}
              </p>
            </div>
            <LiquidUploadZone
              mode={settings.mode}
              onModeChange={(m) => switchStudioMode(m)}
              onDropFile={(f) => void handleFileIncoming(f, false)}
              onSampleReport={() => void loadSampleReport(false, "simulator")}
              onSamplePhoto={() => void loadSamplePhoto(false, "simulator")}
              isAnalyzing={isAnalyzing}
              errorMsg={errorMsg}
            />
          </div>
        )}

        {report && validation.isModeFileMismatch && (
          <div className="max-w-2xl mx-auto my-8 rounded-3xl bg-white border-2 border-[#fdba74] p-7 sm:p-10 shadow-sm space-y-5 text-center">
            <div className="mx-auto size-12 rounded-2xl bg-[#fff5eb] border border-[#fdba74] text-[#ea580c] flex items-center justify-center">
              <AlertTriangle className="size-6" />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-extrabold text-[#1d352a]">
                Photo Lab is built for image files (JPG, PNG, WebP)
              </h2>
              <p className="text-sm text-[#52685d] leading-relaxed max-w-lg mx-auto">
                You currently have a{" "}
                <strong className="text-[#1d352a]">
                  {report.fileKind.toUpperCase()} document ({report.fileName})
                </strong>{" "}
                loaded. Photo Lab tools like Passport sheets, Glossy/Luster finish, and Photo DPI crops only work on image files. Upload a photo to use Photo Lab, or switch back to Document Studio.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <label
                htmlFor="studio-mismatch-photo"
                className="inline-flex items-center justify-center h-10 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-sm px-6 gap-2 pressable cursor-pointer"
              >
                <input
                  id="studio-mismatch-photo"
                  name="studio-photo"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onClick={(e) => {
                    e.currentTarget.value = "";
                  }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setActivePageIdx(0);
                      void handleFileIncoming(f, false);
                    }
                  }}
                />
                <Upload className="size-4" />
                <span>Upload a Photo (JPG / PNG)</span>
              </label>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() =>
                  updateSettings({
                    mode: "document",
                    paperSizeId: "a4",
                    paperStockId: "80gsm",
                    printerProfileId: "universal-safe",
                  })
                }
                className="rounded-full border-[#cde0ca] bg-[#f7faf5] hover:bg-[#ecfdf3] text-[#15803d] font-bold px-5"
              >
                Back to Document Studio
              </Button>
              <button
                type="button"
                onClick={() => void loadSamplePhoto(false, "simulator")}
                className="text-xs font-bold text-[#9a3412] hover:text-[#ea580c] underline underline-offset-4 cursor-pointer"
              >
                Or load 16:9 Photo sample
              </button>
            </div>
          </div>
        )}

        {report && activePage && economics && !validation.isModeFileMismatch && (
          <>
            {(validation.blockers.length > 0 || validation.warnings.length > 0) && (
              <div className="space-y-2">
                {validation.blockers.map((issue) => (
                  <div
                    key={issue.id}
                    className="rounded-2xl bg-[#fef2f2] border border-[#fca5a5] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#991b1b]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <AlertTriangle className="size-4 text-[#dc2626] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-bold">{issue.title}</div>
                        <p className="text-[11px] opacity-90 leading-relaxed">{issue.message}</p>
                      </div>
                    </div>
                    {issue.fixLabel && issue.fixPatch && (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => updateSettings(issue.fixPatch!)}
                        className="rounded-full bg-[#dc2626] hover:bg-[#b91c1c] text-white font-bold px-3.5 shrink-0"
                      >
                        {issue.fixLabel}
                      </Button>
                    )}
                  </div>
                ))}

                {validation.warnings.map((issue) => (
                  <div
                    key={issue.id}
                    className="rounded-2xl bg-[#fff5eb] border border-[#fdba74] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9a3412]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <AlertTriangle className="size-4 text-[#ea580c] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="font-bold">{issue.title}</div>
                        <p className="text-[11px] opacity-90 leading-relaxed">{issue.message}</p>
                      </div>
                    </div>
                    {issue.fixLabel && issue.fixPatch && (
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => updateSettings(issue.fixPatch!)}
                        className="rounded-full border-[#ea580c] text-[#9a3412] hover:bg-[#ea580c] hover:text-white font-bold px-3.5 shrink-0"
                      >
                        {issue.fixLabel}
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div className="rounded-2xl bg-white border border-[#dce7d8] p-4 space-y-3.5 shadow-2xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#52685d] mr-1 inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="size-3.5 text-[#16a34a]" />
                  {isPhotoMode ? "Photo Lab Presets:" : "Document Presets:"}
                </span>
                {modePresets.map((preset) => {
                  const isSelected = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset)}
                      title={preset.subtitle}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer pressable ${
                        isSelected
                          ? "bg-[#ea580c] text-white shadow-xs"
                          : "bg-[#f1f5f9] text-[#334155] hover:bg-[#ecfdf3] hover:text-[#15803d]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-[#ebf2e8] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                    Readiness
                  </div>
                  <div
                    className={`font-measure text-lg font-bold ${
                      report.score >= 85
                        ? "text-[#16a34a]"
                        : report.score >= 58
                          ? "text-[#ea580c]"
                          : "text-[#dc2626]"
                    }`}
                  >
                    {report.score}/100
                  </div>
                </div>

                {isPhotoMode && report.photoMetrics ? (
                  <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                      Native / Target DPI
                    </div>
                    <div className="font-measure text-lg font-bold text-[#1d352a]">
                      {report.photoMetrics.effectiveDpi}
                      <span className="text-xs font-normal text-[#52685d]">
                        {" "}
                        / {settings.photoTargetDpi}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                      Pages
                    </div>
                    <div className="font-measure text-lg font-bold text-[#1d352a] leading-tight">
                      {report.totalPages}
                      <span className="text-xs font-normal text-[#52685d]">
                        {" "}
                        ×{settings.copies}
                      </span>
                    </div>
                    {(report.blankPages.length > 0 || deletedPages.length > 0) && (
                      <div className="font-measure text-[10px] text-[#52685d] mt-0.5 truncate">
                        {economics.effectivePages} print · {report.blankPages.length} blank
                      </div>
                    )}
                  </div>
                )}

                <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                    Sheets
                  </div>
                  <div className="font-measure text-lg font-bold text-[#1d352a]">
                    {economics.totalSheets}
                  </div>
                </div>

                <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                    Stock
                  </div>
                  <div className="font-measure text-lg font-bold text-[#1d352a]">
                    {currentStock.gsm} gsm
                  </div>
                </div>

                {isPhotoMode && report.photoMetrics ? (
                  <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                      Edge Crop
                    </div>
                    <div
                      className={`font-measure text-lg font-bold ${
                        report.photoMetrics.cropLossPercent >= 6 &&
                        settings.photoFitMode === "fill-crop"
                          ? "text-[#ea580c]"
                          : "text-[#16a34a]"
                      }`}
                    >
                      {settings.photoFitMode === "fit-border"
                        ? "0%"
                        : `${report.photoMetrics.cropLossPercent}%`}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                      Spine
                    </div>
                    <div className="font-measure text-lg font-bold text-[#1d352a]">
                      {formatUnit(economics.spineMm, settings.measurementUnit)}
                    </div>
                  </div>
                )}

                <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                    Flagged
                  </div>
                  <div
                    className={`font-measure text-lg font-bold ${
                      unifiedFlaggedCount > 0 || validation.blockers.length > 0
                        ? "text-[#dc2626]"
                        : "text-[#16a34a]"
                    }`}
                  >
                    {unifiedFlaggedCount}
                    <span className="text-xs font-normal text-[#52685d]">
                      {" "}
                      / {report.blankPages.length} blk
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className={`grid ${workspaceGridClass} gap-6 items-start`}>
              {leftOpen && (
                <aside className="space-y-4 min-w-0">
                  <div className="rounded-2xl bg-white border border-[#dce7d8] px-4 py-2 shadow-2xs">
                    {isPhotoMode ? (
                      <Accordion
                        defaultValue={["photo-size", "photo-crop", "photo-color"]}
                        className="w-full"
                      >
                        <AccordionItem value="photo-size">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <ImageIcon className="size-4 text-[#16a34a]" />
                              Photo size & stock
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-3.5 pt-2 pb-4">
                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Lab print size
                              </span>
                              <Select
                                value={settings.paperSizeId}
                                onValueChange={(v) => {
                                  if (v) updateSettings({ paperSizeId: v });
                                }}
                              >
                                <SelectTrigger className="w-full rounded-xl bg-white border-[#d6e4d3]">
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

                            {isPassportSize && (
                              <div className="rounded-xl bg-[#f7faf5] border border-[#cde5d0] p-3 space-y-2">
                                <span className="text-xs font-bold text-[#1d352a] block">
                                  Passport print sheet (4×6 / 5×7 / A4)
                                </span>
                                <Select
                                  value={settings.passportSheetId}
                                  onValueChange={(v) => {
                                    if (v) updateSettings({ passportSheetId: v as PassportSheetId });
                                  }}
                                >
                                  <SelectTrigger className="w-full rounded-xl bg-white border-[#d6e4d3]">
                                    <SelectValue>{selectedPassportLayout.label}</SelectValue>
                                  </SelectTrigger>
                                  <SelectContent>
                                    {passportLayouts.map((lay) => (
                                      <SelectItem key={lay.sheetId} value={lay.sheetId}>
                                        {lay.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <p className="text-[11px] text-[#52685d] leading-relaxed">
                                  {selectedPassportLayout.note}
                                </p>
                              </div>
                            )}

                            {!isPassportSize && (
                              <div className="space-y-1.5">
                                <span className="text-xs font-semibold text-[#3d5448] block">
                                  Orientation
                                </span>
                                <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                  {(["portrait", "landscape"] as const).map((ori) => (
                                    <button
                                      key={ori}
                                      type="button"
                                      onClick={() => updateSettings({ orientation: ori })}
                                      className={`py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                                        settings.orientation === ori
                                          ? "bg-white text-[#1d352a] shadow-xs"
                                          : "text-[#52685d]"
                                      }`}
                                    >
                                      {ori}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Photo paper stock
                              </span>
                              <Select
                                value={currentStock.id}
                                onValueChange={(v) => {
                                  if (v) updateSettings({ paperStockId: v });
                                }}
                              >
                                <SelectTrigger className="w-full rounded-xl bg-white border-[#d6e4d3]">
                                  <SelectValue>{currentStock.label}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {filteredPaperStocks.map((st) => (
                                    <SelectItem key={st.id} value={st.id}>
                                      {st.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs font-semibold text-[#3d5448]">
                                <span>Target output DPI</span>
                                <span className="font-measure font-bold text-[#ea580c]">
                                  {settings.photoTargetDpi} DPI
                                </span>
                              </div>
                              <div className="grid grid-cols-4 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                {[150, 300, 600, 1200].map((dpiVal) => (
                                  <button
                                    key={dpiVal}
                                    type="button"
                                    onClick={() => updateSettings({ photoTargetDpi: dpiVal })}
                                    className={`py-1.5 rounded-lg text-[11px] font-bold font-measure cursor-pointer ${
                                      settings.photoTargetDpi === dpiVal
                                        ? "bg-white text-[#1d352a] shadow-xs"
                                        : "text-[#52685d]"
                                    }`}
                                  >
                                    {dpiVal}
                                  </button>
                                ))}
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <span className="text-[10px] text-[#52685d]">
                                  Custom DPI (72–1200):
                                </span>
                                <input
                                  type="number"
                                  min={72}
                                  max={1200}
                                  step={1}
                                  aria-label="Custom target output DPI"
                                  value={settings.photoTargetDpi}
                                  onChange={(e) =>
                                    updateSettings({
                                      photoTargetDpi: Math.max(
                                        72,
                                        Math.min(1200, Number(e.target.value) || 300)
                                      ),
                                    })
                                  }
                                  className="w-20 h-7 rounded-lg border border-[#d6e4d3] bg-white px-2 text-center font-measure text-xs font-bold text-[#1d352a]"
                                />
                              </div>
                            </div>

                            <div className="space-y-1">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Display units
                              </span>
                              <div className="grid grid-cols-3 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                {(
                                  [
                                    { id: "mm", label: "mm" },
                                    { id: "cm", label: "cm" },
                                    { id: "in", label: "in" },
                                  ] as { id: MeasurementUnit; label: string }[]
                                ).map((u) => (
                                  <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => updateSettings({ measurementUnit: u.id })}
                                    className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                                      settings.measurementUnit === u.id
                                        ? "bg-white text-[#1d352a] shadow-xs"
                                        : "text-[#52685d]"
                                    }`}
                                  >
                                    {u.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="photo-crop">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <Crop className="size-4 text-[#16a34a]" />
                              Crop & framing
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-3.5 pt-2 pb-4">
                            <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                              <button
                                type="button"
                                onClick={() => updateSettings({ photoFitMode: "fill-crop" })}
                                className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                  settings.photoFitMode === "fill-crop"
                                    ? "bg-white text-[#1d352a] shadow-xs"
                                    : "text-[#52685d]"
                                }`}
                              >
                                Borderless Fill
                              </button>
                              <button
                                type="button"
                                onClick={() => updateSettings({ photoFitMode: "fit-border" })}
                                className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                  settings.photoFitMode === "fit-border"
                                    ? "bg-white text-[#1d352a] shadow-xs"
                                    : "text-[#52685d]"
                                }`}
                              >
                                White Border
                              </button>
                            </div>

                            {settings.photoFitMode === "fill-crop" && (
                              <div className="space-y-3 rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs font-medium text-[#3d5448]">
                                    <span>Crop Pan X</span>
                                    <span className="font-measure font-bold text-[#1d352a]">
                                      {settings.photoPanX}%
                                    </span>
                                  </div>
                                  <Slider
                                    aria-label="Photo horizontal crop pan"
                                    min={0}
                                    max={100}
                                    step={1}
                                    value={[settings.photoPanX]}
                                    onValueChange={(v) =>
                                      updateSettings({ photoPanX: Array.isArray(v) ? v[0] : v })
                                    }
                                  />
                                </div>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs font-medium text-[#3d5448]">
                                    <span>Crop Pan Y</span>
                                    <span className="font-measure font-bold text-[#1d352a]">
                                      {settings.photoPanY}%
                                    </span>
                                  </div>
                                  <Slider
                                    aria-label="Photo vertical crop pan"
                                    min={0}
                                    max={100}
                                    step={1}
                                    value={[settings.photoPanY]}
                                    onValueChange={(v) =>
                                      updateSettings({ photoPanY: Array.isArray(v) ? v[0] : v })
                                    }
                                  />
                                </div>
                              </div>
                            )}
                          </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="photo-color">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <Palette className="size-4 text-[#16a34a]" />
                              Color & print finish
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-3.5 pt-2 pb-4">
                            <div className="space-y-1">
                              <div className="flex justify-between text-xs font-medium text-[#3d5448]">
                                <span>Brightness</span>
                                <span className="font-measure font-bold">
                                  {settings.photoBrightness}%
                                </span>
                              </div>
                              <Slider
                                aria-label="Photo brightness"
                                min={70}
                                max={130}
                                step={1}
                                value={[settings.photoBrightness]}
                                onValueChange={(v) =>
                                  updateSettings({
                                    photoBrightness: Array.isArray(v) ? v[0] : v,
                                  })
                                }
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between text-xs font-medium text-[#3d5448]">
                                <span>Contrast</span>
                                <span className="font-measure font-bold">
                                  {settings.photoContrast}%
                                </span>
                              </div>
                              <Slider
                                aria-label="Photo contrast"
                                min={70}
                                max={130}
                                step={1}
                                value={[settings.photoContrast]}
                                onValueChange={(v) =>
                                  updateSettings({
                                    photoContrast: Array.isArray(v) ? v[0] : v,
                                  })
                                }
                              />
                            </div>

                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Studio look
                              </span>
                              <div className="grid grid-cols-3 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                {(
                                  [
                                    { id: "natural", label: "Natural" },
                                    { id: "warm", label: "Warm" },
                                    { id: "bw-studio", label: "B&W" },
                                  ] as { id: PhotoFilter; label: string }[]
                                ).map((flt) => (
                                  <button
                                    key={flt.id}
                                    type="button"
                                    onClick={() => updateSettings({ photoFilter: flt.id })}
                                    className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                      settings.photoFilter === flt.id
                                        ? "bg-white text-[#1d352a] shadow-xs"
                                        : "text-[#52685d]"
                                    }`}
                                  >
                                    {flt.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Paper finish sheen
                              </span>
                              <div className="grid grid-cols-3 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                {(["glossy", "luster", "matte"] as PhotoFinish[]).map((fin) => (
                                  <button
                                    key={fin}
                                    type="button"
                                    onClick={() => updateSettings({ photoFinish: fin })}
                                    className={`py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                                      settings.photoFinish === fin
                                        ? "bg-white text-[#1d352a] shadow-xs"
                                        : "text-[#52685d]"
                                    }`}
                                  >
                                    {fin}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="photo-calculator">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <Calculator className="size-4 text-[#ea580c]" />
                              Print cost calculator
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="pt-2 pb-4">
                            <PrintCostCalculator
                              totalPages={report.totalPages}
                              blankPages={report.blankPages}
                              deletedPages={deletedPages}
                              settings={settings}
                              onUpdateSettings={updateSettings}
                            />
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    ) : (
                      <Accordion
                        defaultValue={["printer-paper", "binding"]}
                        className="w-full"
                      >
                        <AccordionItem value="printer-paper">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <Printer className="size-4 text-[#16a34a]" />
                              Printer & paper
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-3.5 pt-2 pb-4">
                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Printer profile
                              </span>
                              <Select
                                value={settings.printerProfileId}
                                onValueChange={(v) => {
                                  if (v) updateSettings({ printerProfileId: v });
                                }}
                              >
                                <SelectTrigger className="w-full rounded-xl bg-white border-[#d6e4d3]">
                                  <SelectValue>{currentPrinter.shortName}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {filteredPrinters.map((pr) => (
                                    <SelectItem key={pr.id} value={pr.id}>
                                      {pr.name}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <p className="text-[11px] text-[#52685d]">{currentPrinter.notes}</p>
                            </div>

                            {settings.printerProfileId === "custom" && (
                              <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-2.5 space-y-2">
                                <div className="text-[11px] font-bold text-[#1d352a]">
                                  Non-printable margins (mm)
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  {(["top", "right", "bottom", "left"] as const).map((side) => (
                                    <label
                                      key={side}
                                      className="text-[10px] font-measure text-[#52685d] uppercase"
                                    >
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
                                              [side]: Math.max(
                                                0,
                                                Math.min(30, Number(e.target.value) || 0)
                                              ),
                                            },
                                          })
                                        }
                                        className="mt-0.5 w-full h-7 rounded-lg border border-[#cde0ca] bg-white px-2 text-xs text-[#1d352a]"
                                      />
                                    </label>
                                  ))}
                                </div>
                              </div>
                            )}

                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Paper size
                              </span>
                              <Select
                                value={settings.paperSizeId}
                                onValueChange={(v) => {
                                  if (v) updateSettings({ paperSizeId: v });
                                }}
                              >
                                <SelectTrigger className="w-full rounded-xl bg-white border-[#d6e4d3]">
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

                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Paper stock (gsm)
                              </span>
                              <Select
                                value={currentStock.id}
                                onValueChange={(v) => {
                                  if (v) updateSettings({ paperStockId: v });
                                }}
                              >
                                <SelectTrigger className="w-full rounded-xl bg-white border-[#d6e4d3]">
                                  <SelectValue>{currentStock.label}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {filteredPaperStocks.map((st) => (
                                    <SelectItem key={st.id} value={st.id}>
                                      {st.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>

                            <div className="space-y-1">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Orientation
                              </span>
                              <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                {(["portrait", "landscape"] as const).map((ori) => (
                                  <button
                                    key={ori}
                                    type="button"
                                    onClick={() => updateSettings({ orientation: ori })}
                                    className={`py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                                      settings.orientation === ori
                                        ? "bg-white text-[#1d352a] shadow-xs"
                                        : "text-[#52685d]"
                                    }`}
                                  >
                                    {ori}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Display units
                              </span>
                              <div className="grid grid-cols-3 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                {(
                                  [
                                    { id: "mm", label: "mm" },
                                    { id: "cm", label: "cm" },
                                    { id: "in", label: "in" },
                                  ] as { id: MeasurementUnit; label: string }[]
                                ).map((u) => (
                                  <button
                                    key={u.id}
                                    type="button"
                                    onClick={() => updateSettings({ measurementUnit: u.id })}
                                    className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                                      settings.measurementUnit === u.id
                                        ? "bg-white text-[#1d352a] shadow-xs"
                                        : "text-[#52685d]"
                                    }`}
                                  >
                                    {u.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="binding">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <BookOpen className="size-4 text-[#16a34a]" />
                              Binding ({currentBinding.shortName})
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-3.5 pt-2 pb-4">
                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Binding type
                              </span>
                              <Select
                                value={settings.bindingId}
                                onValueChange={(v) => {
                                  if (v) updateSettings({ bindingId: v });
                                }}
                              >
                                <SelectTrigger className="w-full rounded-xl bg-white border-[#d6e4d3]">
                                  <SelectValue>{currentBinding.shortName}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {BINDING_PROFILES.map((b) => {
                                    const disabledReason = validation.disabledBindings[b.id];
                                    return (
                                      <SelectItem
                                        key={b.id}
                                        value={b.id}
                                        disabled={Boolean(disabledReason)}
                                      >
                                        {disabledReason
                                          ? `${b.name} — (${disabledReason})`
                                          : b.name}
                                      </SelectItem>
                                    );
                                  })}
                                </SelectContent>
                              </Select>
                            </div>

                            {settings.bindingId !== "none" && (
                              <>
                                <div className="space-y-1">
                                  <span className="text-xs font-semibold text-[#3d5448] block">
                                    Binding edge
                                  </span>
                                  <div className="grid grid-cols-3 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                    {(["left", "top", "right"] as const).map((side) => (
                                      <button
                                        key={side}
                                        type="button"
                                        onClick={() => updateSettings({ bindingSide: side })}
                                        className={`py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer ${
                                          settings.bindingSide === side
                                            ? "bg-white text-[#1d352a] shadow-xs"
                                            : "text-[#52685d]"
                                        }`}
                                      >
                                        {side}
                                      </button>
                                    ))}
                                  </div>
                                </div>

                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs font-medium text-[#3d5448]">
                                    <span>Binding clearance</span>
                                    <span className="font-measure font-bold text-[#ea580c]">
                                      {formatUnit(settings.bindingMarginMm, settings.measurementUnit)}
                                    </span>
                                  </div>
                                  <Slider
                                    aria-label="Binding safety margin in mm"
                                    min={6}
                                    max={30}
                                    step={1}
                                    value={[settings.bindingMarginMm]}
                                    onValueChange={(v) =>
                                      updateSettings({
                                        bindingMarginMm: Array.isArray(v) ? v[0] : v,
                                      })
                                    }
                                  />
                                </div>

                                {settings.bindingId === "spiral" && (
                                  <div className="rounded-xl bg-[#fff5eb] border border-[#fdba74] p-3 space-y-3">
                                    <div className="space-y-1">
                                      <div className="flex justify-between text-[11px] font-medium text-[#9a3412]">
                                        <span>Hole centre from edge</span>
                                        <span className="font-measure">
                                          {formatUnit(settings.spiralHoleDistMm, settings.measurementUnit)}
                                        </span>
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
                                      <div className="flex justify-between text-[11px] font-medium text-[#9a3412]">
                                        <span>Hole diameter</span>
                                        <span className="font-measure">
                                          {formatUnit(settings.spiralHoleSizeMm, settings.measurementUnit)}
                                        </span>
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

                            {showBookCoverSwatches && (
                              <div className="space-y-1.5 pt-1">
                                <span className="text-xs font-semibold text-[#3d5448] block">
                                  3D Book cover color
                                </span>
                                <div className="flex items-center gap-2.5 p-1.5">
                                  {BOOK_COVER_COLORS.map((col) => {
                                    const active = settings.bookCoverColorId === col.id;
                                    return (
                                      <button
                                        key={col.id}
                                        type="button"
                                        title={col.label}
                                        aria-label={`Select ${col.label} book cover`}
                                        onClick={() => updateSettings({ bookCoverColorId: col.id })}
                                        style={{ backgroundColor: col.hex }}
                                        className={`size-6 rounded-full border-2 transition-transform cursor-pointer ${
                                          active
                                            ? "scale-110 ring-2 ring-[#ea580c] ring-offset-2 border-white"
                                            : "border-white/80 hover:scale-105"
                                        }`}
                                      />
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="layout-color">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <Layers className="size-4 text-[#16a34a]" />
                              Layout & color
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-3.5 pt-2 pb-4">
                            <div className="space-y-1">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Sides (Duplex)
                              </span>
                              <div className="grid grid-cols-3 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                {(
                                  [
                                    { id: "single", label: "Single" },
                                    { id: "duplex-long", label: "2-Side L" },
                                    { id: "duplex-short", label: "2-Side S" },
                                  ] as const
                                ).map((s) => {
                                  const disabled =
                                    s.id !== "single" && Boolean(validation.duplexDisabledReason);
                                  return (
                                    <button
                                      key={s.id}
                                      type="button"
                                      disabled={disabled}
                                      title={disabled ? validation.duplexDisabledReason ?? "" : ""}
                                      onClick={() => updateSettings({ duplexMode: s.id })}
                                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                        settings.duplexMode === s.id
                                          ? "bg-white text-[#1d352a] shadow-xs"
                                          : "text-[#52685d]"
                                      }`}
                                    >
                                      {s.label}
                                    </button>
                                  );
                                })}
                              </div>
                              {validation.duplexDisabledReason && (
                                <p className="text-[10px] text-[#52685d]">
                                  {validation.duplexDisabledReason}
                                </p>
                              )}
                            </div>

                            <div className="space-y-1">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Ink mode
                              </span>
                              <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
                                {(["color", "bw"] as const).map((c) => (
                                  <button
                                    key={c}
                                    type="button"
                                    onClick={() => updateSettings({ colorMode: c })}
                                    className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                                      settings.colorMode === c
                                        ? "bg-white text-[#1d352a] shadow-xs"
                                        : "text-[#52685d]"
                                    }`}
                                  >
                                    {c === "color" ? "Full Color" : "Black & White"}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <span className="text-xs font-semibold text-[#3d5448] block">
                                Print paper simulation
                              </span>
                              <Select
                                value={settings.colorSimulation}
                                onValueChange={(v) => {
                                  if (v)
                                    updateSettings({
                                      colorSimulation: v as typeof settings.colorSimulation,
                                    });
                                }}
                              >
                                <SelectTrigger className="w-full rounded-xl bg-white border-[#d6e4d3]">
                                  <SelectValue>{currentSim.label}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {COLOR_SIMULATIONS.map((sim) => (
                                    <SelectItem key={sim.id} value={sim.id}>
                                      {sim.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="nudges">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <Move className="size-4 text-[#16a34a]" />
                              Placement & nudges
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-3.5 pt-2 pb-4 text-xs">
                            <div className="space-y-1">
                              <div className="flex justify-between font-medium text-[#3d5448]">
                                <span>Horizontal nudge (X)</span>
                                <span className="font-measure font-bold">
                                  {formatUnit(settings.nudgeXMm, settings.measurementUnit, true)}
                                </span>
                              </div>
                              <Slider
                                aria-label="Horizontal placement nudge"
                                min={-15}
                                max={15}
                                step={0.5}
                                value={[settings.nudgeXMm]}
                                onValueChange={(v) =>
                                  updateSettings({ nudgeXMm: Array.isArray(v) ? v[0] : v })
                                }
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between font-medium text-[#3d5448]">
                                <span>Vertical nudge (Y)</span>
                                <span className="font-measure font-bold">
                                  {formatUnit(settings.nudgeYMm, settings.measurementUnit, true)}
                                </span>
                              </div>
                              <Slider
                                aria-label="Vertical placement nudge in mm"
                                min={-15}
                                max={15}
                                step={0.5}
                                value={[settings.nudgeYMm]}
                                onValueChange={(v) =>
                                  updateSettings({ nudgeYMm: Array.isArray(v) ? v[0] : v })
                                }
                              />
                            </div>

                            <label className="flex items-center justify-between cursor-pointer pt-1">
                              <span>Center inside safe frame</span>
                              <Switch
                                size="sm"
                                checked={settings.centerInSafeFrame}
                                onCheckedChange={(c) =>
                                  updateSettings({ centerInSafeFrame: c })
                                }
                              />
                            </label>
                            <label className="flex items-center justify-between cursor-pointer">
                              <span>Mirror X on duplex even pages</span>
                              <Switch
                                size="sm"
                                checked={settings.mirrorDuplexX}
                                onCheckedChange={(c) => updateSettings({ mirrorDuplexX: c })}
                              />
                            </label>
                            <label className="flex items-center justify-between cursor-pointer">
                              <span>Stamp safe page numbers</span>
                              <Switch
                                size="sm"
                                checked={settings.stampPageNumbers}
                                onCheckedChange={(c) =>
                                  updateSettings({ stampPageNumbers: c })
                                }
                              />
                            </label>
                          </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="overlays">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <Eye className="size-4 text-[#16a34a]" />
                              Overlays & bleed
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="space-y-2.5 pt-2 pb-4 text-xs">
                            {(
                              [
                                ["showRedZone", "Hardware unprintable border"],
                                ["showBindingStrip", "Binding clearance strip"],
                                ["showSafeArea", "Green safe area frame"],
                                ["showHolesStaples", "Spiral holes / staple marks"],
                                ["showGutterShadow", "Spine fold shadow"],
                                ["showRulerGuides", "Top & left cm ruler guides"],
                                ["removeBlankPages", "Strip blank pages in Auto-Fix"],
                              ] as const
                            ).map(([key, label]) => (
                              <label
                                key={key}
                                className="flex items-center justify-between cursor-pointer"
                              >
                                <span className="text-[#3d5448]">{label}</span>
                                <Switch
                                  size="sm"
                                  checked={settings.overlays[key]}
                                  onCheckedChange={(c) => updateOverlays({ [key]: c })}
                                />
                              </label>
                            ))}

                            <label className="flex items-center justify-between cursor-pointer pt-2 border-t border-[#e8f0e5]">
                              <span className="font-semibold text-[#1d352a]">
                                Commercial 6 mm bleed & trim marks
                              </span>
                              <Switch
                                size="sm"
                                checked={settings.includeBleedMarks}
                                onCheckedChange={(c) =>
                                  updateSettings({ includeBleedMarks: c })
                                }
                              />
                            </label>
                          </AccordionContent>
                        </AccordionItem>

                        <AccordionItem value="calculator">
                          <AccordionTrigger className="text-sm font-bold text-[#1d352a]">
                            <span className="inline-flex items-center gap-2">
                              <Calculator className="size-4 text-[#ea580c]" />
                              Print cost calculator
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="pt-2 pb-4">
                            <PrintCostCalculator
                              totalPages={report.totalPages}
                              blankPages={report.blankPages}
                              deletedPages={deletedPages}
                              settings={settings}
                              onUpdateSettings={updateSettings}
                            />
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                    )}
                  </div>
                </aside>
              )}

              <div className="min-w-0 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setLeftOpen((v) => !v)}
                      title={leftOpen ? "Hide controls for full-width canvas" : "Show controls"}
                      className="hidden xl:inline-flex rounded-full px-3 gap-1.5 text-xs font-semibold text-[#3d5448] bg-white shrink-0"
                    >
                      {leftOpen ? (
                        <>
                          <PanelLeftClose className="size-3.5" />
                          <span>Controls</span>
                        </>
                      ) : (
                        <>
                          <PanelLeftOpen className="size-3.5" />
                          <span>Controls</span>
                        </>
                      )}
                    </Button>

                    <div className="inline-flex flex-wrap items-center gap-0.5 rounded-full bg-white border border-[#dce7d8] p-1 shadow-2xs">
                      {viewTabs.map((tab) => {
                        const active = activeTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setPreferredStudioTab(tab.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                              active
                                ? "bg-[#ea580c] text-white shadow-xs"
                                : "text-[#475569] hover:text-[#1d352a] hover:bg-[#f7faf5]"
                            }`}
                          >
                            {tab.icon}
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isPhotoMode &&
                      report.fileKind === "image" &&
                      isPassportSize &&
                      !validation.isExportBlocked && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isFixing}
                          onClick={() => void handleAutoFix(true)}
                          className="h-9 rounded-full border-[#cde0ca] bg-white hover:bg-[#ecfdf3] text-[#15803d] font-bold text-xs px-3.5 gap-1.5"
                        >
                          <Download className="size-3.5" />
                          <span>
                            {selectedPassportLayout.copies}-Up{" "}
                            {selectedPassportLayout.sheetShortName} Sheet
                          </span>
                        </Button>
                      )}

                    <Button
                      size="sm"
                      disabled={isFixing || validation.isExportBlocked}
                      onClick={() => void handleAutoFix(false)}
                      className="h-9 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-xs px-4 gap-1.5 shadow-xs pressable disabled:opacity-50"
                    >
                      <Sparkles className="size-3.5" />
                      <span>
                        {validation.isExportBlocked
                          ? "Fix setting conflict first"
                          : isFixing
                            ? "Generating..."
                            : validation.allowedExportMode === "photo-jpeg"
                              ? `Export ${settings.photoTargetDpi} DPI Photo`
                              : validation.allowedExportMode === "photo-on-doc-pdf"
                                ? `Export ${currentPaper.shortName} PDF`
                                : selectedFixPages === "all"
                                  ? "Auto-Fix & Download PDF"
                                  : `Auto-Fix ${selectedFixCount} Page(s)`}
                      </span>
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleDownloadTextReport}
                      title="Download Preflight Text Report (.txt)"
                      className="h-9 rounded-full bg-white text-xs font-semibold text-[#3d5448] px-3 gap-1.5"
                    >
                      <Download className="size-3.5" />
                      <span className="hidden sm:inline">.txt Report</span>
                    </Button>
                  </div>
                </div>

                {fixResult && (
                  <div className="rounded-2xl bg-[#ecfdf3] border border-[#bbf7d0] px-4 py-3 text-xs text-[#166534] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <CheckCircle2 className="size-4 text-[#16a34a] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <span className="font-bold">Downloaded {fixResult.fileName}</span>
                        <span className="text-[#3d5448] ml-2">
                          {fixResult.adjustmentsSummary.join(" · ")}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearFixResult}
                      className="text-[11px] font-bold text-[#15803d] hover:underline shrink-0 cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                )}

                {activeTab === "simulator" && (
                  <PageInspector
                    pages={report.pages}
                    totalPages={report.totalPages}
                    report={report}
                    validation={validation}
                    settings={settings}
                    isScanning={isAnalyzing}
                    photoMetrics={report.photoMetrics}
                    activePageIdx={safeIdx}
                    onChangePageIdx={setActivePageIdx}
                    onUpdateOverlays={updateOverlays}
                  />
                )}

                {activeTab === "book" && !isPhotoMode && !validation.book3dDisabledReason && (
                  <BoundBook3D
                    pages={report.pages}
                    totalPages={report.totalPages}
                    spineMm={economics.spineMm}
                    settings={settings}
                    activePageIdx={safeIdx}
                    onChangePageIdx={setActivePageIdx}
                    onChangeCoverColor={(colId) => updateSettings({ bookCoverColorId: colId })}
                  />
                )}

                {(activeTab === "desk" || activeTab === "ruler" || activeTab === "camera") && (
                  <RealSizeStudio
                    page={activePage}
                    settings={settings}
                    calibratedPxPerMm={usage.calibratedPxPerMm}
                    onSaveCalibration={saveCalibration}
                    activeMode={activeTab}
                  />
                )}

                {!isPhotoMode && report.pages.length > 1 && (
                  <div className="rounded-2xl bg-white border border-[#dce7d8] p-4 space-y-3 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-[#1d352a]">
                          Every page, checked ({report.pages.length}
                          {report.totalPages > report.pages.length
                            ? ` of ${report.totalPages} previewed`
                            : " pages"}
                          )
                        </h3>
                        {report.totalPages > report.pages.length && (
                          <p className="text-[11px] text-[#52685d]">
                            Auto-Fix still processes all {report.totalPages} pages in your PDF.
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {deletedPages.length > 0 && (
                          <button
                            type="button"
                            onClick={restoreAllDeletedPages}
                            className="px-2.5 py-1 rounded-full bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] hover:bg-[#fee2e2] font-bold cursor-pointer mr-1"
                          >
                            Restore {deletedPages.length} deleted
                          </button>
                        )}
                        <span className="text-[#52685d] mr-1">Auto-Fix scope:</span>
                        <button
                          type="button"
                          onClick={() => selectFixPreset("all")}
                          className={`px-2.5 py-1 rounded-full font-bold cursor-pointer ${
                            selectedFixPages === "all"
                              ? "bg-[#ea580c] text-white"
                              : "bg-[#f1f5f9] text-[#475569] hover:text-[#1d352a]"
                          }`}
                        >
                          All
                        </button>
                        <button
                          type="button"
                          onClick={() => selectFixPreset("flagged")}
                          className="px-2.5 py-1 rounded-full bg-[#f1f5f9] hover:bg-[#fff5eb] text-[#475569] hover:text-[#9a3412] font-bold cursor-pointer"
                        >
                          Flagged
                        </button>
                        <button
                          type="button"
                          onClick={() => selectFixPreset("none")}
                          className="px-2.5 py-1 rounded-full bg-[#f1f5f9] hover:bg-[#fef2f2] text-[#475569] hover:text-[#991b1b] font-bold cursor-pointer"
                        >
                          Clear
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-3 overflow-x-auto pb-1">
                      {report.pages.map((p, idx) => {
                        const isSelected = idx === safeIdx;
                        const isDeleted = deletedPages.includes(p.pageNumber);
                        const fixChecked = isPageSelectedForFix(p.pageNumber);
                        const aspect = p.widthMm / Math.max(1, p.heightMm);
                        const thumbWidthClass =
                          aspect > 1.1
                            ? "w-52 sm:w-60"
                            : aspect >= 0.9
                              ? "w-44 sm:w-48"
                              : "w-36 sm:w-44";
                        const unifiedThumb = getUnifiedPageStatus(p, report, validation);
                        const statusColor = isDeleted
                          ? "border-[#fecaca] bg-[#fef2f2] text-[#991b1b]"
                          : p.isBlank
                            ? "border-[#cbd5e1] bg-[#f8fafc] text-[#475569]"
                            : unifiedThumb.status === "danger"
                              ? "border-[#fca5a5] bg-[#fef2f2] text-[#991b1b]"
                              : unifiedThumb.status === "warn"
                                ? "border-[#fdba74] bg-[#fff5eb] text-[#9a3412]"
                                : "border-[#bbf7d0] bg-[#ecfdf3] text-[#15803d]";
                        return (
                          <div
                            key={p.pageNumber}
                            className={`relative shrink-0 ${thumbWidthClass} rounded-xl border-2 p-2 transition-all ${
                              isDeleted
                                ? "border-[#fecaca] bg-[#fef2f2]/60 opacity-65"
                                : isSelected
                                  ? "border-[#ea580c] ring-2 ring-[#ea580c]/20 bg-white"
                                  : "border-[#e2ece0] bg-[#f9fcf8] hover:border-[#16a34a]"
                            }`}
                          >
                            {(report.fileKind === "pdf" || report.fileKind === "docx") && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleDeletePage(p.pageNumber);
                                }}
                                title={
                                  isDeleted
                                    ? "Restore page"
                                    : "Delete page from exported PDF"
                                }
                                aria-label={
                                  isDeleted
                                    ? `Restore page ${p.pageNumber}`
                                    : `Delete page ${p.pageNumber}`
                                }
                                className={`absolute top-2.5 left-2.5 z-10 size-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                                  isDeleted
                                    ? "bg-[#dc2626] border-[#dc2626] text-white"
                                    : "bg-white/95 border-[#cbd5e1] text-[#64748b] hover:border-[#dc2626] hover:text-[#dc2626]"
                                }`}
                              >
                                {isDeleted ? (
                                  <RotateCcw className="size-3" />
                                ) : (
                                  <Trash2 className="size-3" />
                                )}
                              </button>
                            )}

                            {(report.fileKind === "pdf" || report.fileKind === "docx") && !isDeleted && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleFixPage(p.pageNumber);
                                }}
                                title={
                                  fixChecked
                                    ? "Included in Auto-Fix (click to keep original)"
                                    : "Skipped in Auto-Fix (click to include)"
                                }
                                className={`absolute top-2.5 right-2.5 z-10 size-5 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                                  fixChecked
                                    ? "bg-[#ea580c] border-[#ea580c] text-white shadow-2xs"
                                    : "bg-white/95 border-[#cbd5e1] text-transparent hover:border-[#ea580c]"
                                }`}
                              >
                                <Check className="size-3 stroke-[3]" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => setActivePageIdx(idx)}
                              className="w-full text-left cursor-pointer"
                            >
                              <div
                                style={{ aspectRatio: `${p.widthMm} / ${p.heightMm}` }}
                                className="w-full rounded bg-white border border-[#e6efe4] overflow-hidden mb-1.5"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={p.previewDataUrl}
                                  alt={`Thumbnail page ${p.pageNumber}`}
                                  className="w-full h-full object-contain"
                                />
                              </div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span
                                  className={`font-measure font-bold ${
                                    isDeleted ? "line-through text-[#991b1b]" : "text-[#1d352a]"
                                  }`}
                                >
                                  p.{p.pageNumber}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded-full border text-[9px] font-bold ${statusColor}`}
                                >
                                  {isDeleted
                                    ? "Deleted"
                                    : p.isBlank
                                      ? "Blank"
                                      : p.hits.length > 0
                                        ? `${p.hits.length} risk`
                                        : unifiedThumb.status === "danger"
                                          ? "Check"
                                          : unifiedThumb.status === "warn"
                                            ? "Warn"
                                            : "Safe"}
                                </span>
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl bg-white border border-[#dce7d8] p-4 sm:p-5 space-y-3.5 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
                      Preflight Report
                    </h2>
                    <div className="flex items-center gap-3">
                      <Link
                        href="/tools"
                        className="text-[11px] font-bold text-[#ea580c] hover:underline"
                      >
                        Open Pro Prepress Tools →
                      </Link>
                      <span className="font-measure text-[11px] font-bold text-[#15803d]">
                        {report.issues.length} check{report.issues.length !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>

                  {(report.pdfDeep || report.cmykStats) && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                      {report.pdfDeep && (
                        <>
                          <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                              Color Space
                            </div>
                            <div className="font-measure text-xs font-bold text-[#1d352a] mt-0.5 truncate">
                              {report.pdfDeep.hasCmykContent && !report.pdfDeep.hasRgbContent
                                ? "CMYK Ready"
                                : report.pdfDeep.hasRgbContent
                                  ? settings.colorMode === "bw"
                                    ? "RGB (B&W Print)"
                                    : "RGB (Needs CMYK)"
                                  : report.pdfDeep.hasGrayContent
                                    ? "Grayscale (K)"
                                    : "Standard"}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                              Fonts
                            </div>
                            <div
                              className={`font-measure text-xs font-bold mt-0.5 ${
                                report.pdfDeep.unembeddedFonts.length > 0
                                  ? "text-[#dc2626]"
                                  : "text-[#15803d]"
                              }`}
                            >
                              {report.pdfDeep.fonts.length === 0
                                ? "Outlined / Raster"
                                : report.pdfDeep.unembeddedFonts.length > 0
                                  ? `${report.pdfDeep.unembeddedFonts.length} Missing`
                                  : report.pdfDeep.fonts.every((f) => f.isBase14)
                                    ? `${report.pdfDeep.fonts.length} Base-14`
                                    : `${report.pdfDeep.fonts.length} Ready`}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                              PDF Boxes
                            </div>
                            <div className="font-measure text-xs font-bold text-[#1d352a] mt-0.5">
                              {report.pdfDeep.pageBoxes[0]?.hasExplicitTrimBox
                                ? `Trim + ${report.pdfDeep.pageBoxes[0].minBleedMm} mm`
                                : "MediaBox only"}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                              Placed Images
                            </div>
                            <div
                              className={`font-measure text-xs font-bold mt-0.5 ${
                                report.pdfDeep.lowResImages.length > 0
                                  ? "text-[#c2410c]"
                                  : "text-[#15803d]"
                              }`}
                            >
                              {report.pdfDeep.placedImages.length === 0
                                ? "Vector Only"
                                : `Min ${Math.min(...report.pdfDeep.placedImages.map((i) => i.effectiveDpi))} PPI`}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                              Spot / Dielines
                            </div>
                            <div className="font-measure text-xs font-bold text-[#1d352a] mt-0.5 truncate">
                              {report.pdfDeep.spotPlates.length === 0
                                ? "None"
                                : `${report.pdfDeep.spotPlates.length} Plate(s)`}
                            </div>
                          </div>
                        </>
                      )}

                      {report.cmykStats && (() => {
                        const isUncoatedOffice =
                          settings.paperStockId === "70gsm" ||
                          settings.paperStockId === "80gsm" ||
                          settings.paperStockId === "100gsm";
                        const liveTacLimit =
                          settings.mode === "photo" ||
                          settings.printerProfileId === "commercial-offset" ||
                          !isUncoatedOffice
                            ? 300
                            : 260;
                        return (
                          <div className="rounded-xl bg-[#f7faf5] border border-[#e3ede0] px-3 py-2">
                            <div className="text-[10px] font-semibold uppercase tracking-wide text-[#52685d]">
                              Peak TAC
                            </div>
                            <div
                              className={`font-measure text-xs font-bold mt-0.5 ${
                                report.cmykStats.peakTacPercent > liveTacLimit
                                  ? "text-[#dc2626]"
                                  : "text-[#15803d]"
                              }`}
                            >
                              {report.cmykStats.peakTacPercent}% / {liveTacLimit}%
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  <div
                    className={`grid grid-cols-1 ${
                      report.issues.length > 1 ? "md:grid-cols-2" : ""
                    } gap-2.5`}
                  >
                    {report.issues.map((issue) => {
                      const tone =
                        issue.severity === "critical"
                          ? "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
                          : issue.severity === "warning"
                            ? "bg-[#fff5eb] border-[#fdba74] text-[#9a3412]"
                            : issue.severity === "tip"
                              ? "bg-[#f8fafc] border-[#e2e8f0] text-[#334155]"
                              : "bg-[#ecfdf3] border-[#bbf7d0] text-[#166534]";
                      return (
                        <div
                          key={issue.id}
                          className={`rounded-xl border p-3.5 space-y-1 overflow-hidden ${tone}`}
                        >
                          <div className="text-xs font-bold flex items-start gap-1.5">
                            {issue.severity === "pass" ? (
                              <CheckCircle2 className="size-3.5 shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="size-3.5 shrink-0 mt-0.5" />
                            )}
                            <span className="break-words min-w-0">{issue.title}</span>
                          </div>
                          <p className="text-[11px] opacity-90 leading-relaxed break-words">
                            {issue.description}
                          </p>
                          {issue.severity !== "pass" && (
                            <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                              {issue.category === "paper-size" &&
                                report.pages[0] &&
                                ((report.pages[0].widthMm > report.pages[0].heightMm &&
                                  settings.orientation === "portrait") ||
                                  (report.pages[0].heightMm > report.pages[0].widthMm &&
                                    settings.orientation === "landscape")) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSettings({
                                        orientation:
                                          report.pages[0].widthMm > report.pages[0].heightMm
                                            ? "landscape"
                                            : "portrait",
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded-full bg-white/95 hover:bg-white border border-current/25 px-2.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer"
                                  >
                                    Switch to{" "}
                                    {report.pages[0].widthMm > report.pages[0].heightMm
                                      ? "Landscape"
                                      : "Portrait"}
                                  </button>
                                )}
                              {issue.autoFixable && !validation.isExportBlocked && (
                                <button
                                  type="button"
                                  disabled={isFixing}
                                  onClick={() => void handleAutoFix(false)}
                                  className="inline-flex items-center gap-1 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white px-2.5 py-0.5 text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
                                >
                                  <Sparkles className="size-2.5" />
                                  <span>Auto-Fix now</span>
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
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
