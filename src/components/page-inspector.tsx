"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  GripVertical,
  Maximize2,
  Minimize2,
  Ruler,
  ScanLine,
  Scissors,
  SplitSquareHorizontal,
} from "lucide-react";
import { AnalyzedPage, PhotoMetrics, PreflightReport } from "@/lib/preflight-engine";
import {
  COLOR_SIMULATIONS,
  computePageZonesMm,
  formatDimsPair,
  formatUnit,
  getBindingSpec,
  getPaperSpec,
  PrintSettings,
} from "@/lib/print-standards";
import { getUnifiedPageStatus, PrintConfigValidation } from "@/lib/print-validator";
import {
  CMYK_PROFILES,
  CmykProfileId,
  CmykProofViewMode,
  loadDataUrlToCanvas,
  renderCmykProofDataUrl,
} from "@/lib/cmyk-engine";
import { useCanvasZoom } from "@/hooks/use-canvas-zoom";
import { StudioZoomBar } from "./studio-zoom-bar";
import { Button } from "@/components/ui/button";

type InspectorViewMode = "blueprint" | "original" | "split" | "side-by-side";

interface PageInspectorProps {
  pages: AnalyzedPage[];
  totalPages: number;
  report: PreflightReport;
  validation: PrintConfigValidation;
  settings: PrintSettings;
  isScanning: boolean;
  photoMetrics?: PhotoMetrics;
  activePageIdx: number;
  onChangePageIdx: (idx: number) => void;
  onUpdateOverlays: (patch: Partial<PrintSettings["overlays"]>) => void;
}

export function PageInspector({
  pages,
  totalPages,
  report,
  validation,
  settings,
  isScanning,
  photoMetrics,
  activePageIdx,
  onChangePageIdx,
  onUpdateOverlays,
}: PageInspectorProps) {
  const [viewMode, setViewMode] = useState<InspectorViewMode>("blueprint");
  const [splitPct, setSplitPct] = useState(50);
  const [isDraggingSplit, setIsDraggingSplit] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cmykMode, setCmykMode] = useState<CmykProofViewMode>("original");
  const [cmykProfileId, setCmykProfileId] = useState<CmykProfileId>("fogra39");
  const [proofedDataUrl, setProofedDataUrl] = useState<string | null>(null);
  const splitFrameRef = useRef<HTMLDivElement | null>(null);

  const zoom = useCanvasZoom({ min: 0.5, max: 3.5, step: 0.25, initialScale: 1 });
  const { resetZoom } = zoom;

  useEffect(() => {
    resetZoom();
  }, [report.fileName, report.analyzedAt, isFullscreen, resetZoom]);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  const page = pages[activePageIdx] ?? pages[0];
  const currentPreviewUrl = page?.previewDataUrl ?? "";

  useEffect(() => {
    if (!currentPreviewUrl || cmykMode === "original") {
      setProofedDataUrl(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const canvas = await loadDataUrlToCanvas(currentPreviewUrl);
        if (cancelled) return;
        const url = renderCmykProofDataUrl(canvas, cmykProfileId, cmykMode, true);
        if (!cancelled) setProofedDataUrl(url);
      } catch {
        if (!cancelled) setProofedDataUrl(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentPreviewUrl, cmykMode, cmykProfileId]);

  if (!page) return null;

  const zones = computePageZonesMm(settings, page.pageNumber);
  const binding = getBindingSpec(settings.bindingId);
  const targetPaper = getPaperSpec(settings.paperSizeId);
  const ov = settings.overlays;

  const pctX = (mm: number) => `${Math.min(45, (mm / page.widthMm) * 100)}%`;
  const pctY = (mm: number) => `${Math.min(45, (mm / page.heightMm) * 100)}%`;

  const isPhoto = settings.mode === "photo" && Boolean(photoMetrics);
  const aspectRatio = page.widthMm / page.heightMm;
  const unifiedStatus = getUnifiedPageStatus(page, report, validation);

  const simSpec =
    COLOR_SIMULATIONS.find((c) => c.id === settings.colorSimulation) ?? COLOR_SIMULATIONS[0];

  let computedFilter = "none";
  if (isPhoto) {
    const parts: string[] = [];
    if (settings.photoBrightness !== 100) parts.push(`brightness(${settings.photoBrightness}%)`);
    if (settings.photoContrast !== 100) parts.push(`contrast(${settings.photoContrast}%)`);
    if (settings.photoFilter === "warm") parts.push("sepia(18%) saturate(112%)");
    if (settings.photoFilter === "bw-studio") parts.push("grayscale(100%) contrast(114%)");
    computedFilter = parts.length > 0 ? parts.join(" ") : "none";
  } else if (settings.colorMode === "bw" || settings.grayscalePreview) {
    computedFilter =
      settings.colorSimulation === "laser-bw" || settings.colorSimulation === "photocopy"
        ? simSpec.cssFilter
        : "grayscale(100%)";
  } else if (simSpec.cssFilter !== "none") {
    computedFilter = simSpec.cssFilter;
  }

  const isEvenDuplex = settings.duplexMode !== "single" && page.pageNumber % 2 === 0;
  const effectiveNudgeX = isPhoto
    ? 0
    : isEvenDuplex && settings.mirrorDuplexX
      ? -settings.nudgeXMm
      : settings.nudgeXMm;
  const effectiveNudgeY = isPhoto ? 0 : settings.nudgeYMm;
  const nudgeXPct = (effectiveNudgeX / page.widthMm) * 100;
  const nudgeYPct = (effectiveNudgeY / page.heightMm) * 100;

  const autoFixedPadding = !isPhoto
    ? `${pctY(
        Math.max(
          zones.hardware.top + 3,
          zones.bindingEdge === "top" ? zones.bindingGutterMm + 2 : 0
        )
      )} ${pctX(
        Math.max(
          zones.hardware.right + 3,
          zones.bindingEdge === "right" ? zones.bindingGutterMm + 2 : 0
        )
      )} ${pctY(zones.hardware.bottom + 3.5)} ${pctX(
        Math.max(
          zones.hardware.left + 3,
          zones.bindingEdge === "left" ? zones.bindingGutterMm + 2 : 0
        )
      )}`
    : settings.photoFitMode === "fit-border"
      ? "4.5%"
      : "0%";

  const updateSplitFromClientX = (clientX: number) => {
    if (!splitFrameRef.current) return;
    const rect = splitFrameRef.current.getBoundingClientRect();
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(8, Math.min(92, raw)));
  };

  const renderRulers = () => {
    if (!ov.showRulerGuides) return null;
    return (
      <>
        <div className="absolute top-0 inset-x-0 h-3.5 bg-white/95 border-b border-[#1d352a]/20 z-20 flex pointer-events-none">
          {Array.from({ length: Math.ceil(page.widthMm / 10) }).map((_, cm) => (
            <div
              key={cm}
              style={{ width: `${(10 / page.widthMm) * 100}%` }}
              className="h-full border-l border-[#1d352a]/30 text-[7px] font-measure text-[#1d352a] pl-0.5"
            >
              {cm % 2 === 0 ? cm : ""}
            </div>
          ))}
        </div>
        <div className="absolute left-0 inset-y-0 w-3.5 bg-white/95 border-r border-[#1d352a]/20 z-20 flex flex-col pointer-events-none">
          {Array.from({ length: Math.ceil(page.heightMm / 10) }).map((_, cm) => (
            <div
              key={cm}
              style={{ height: `${(10 / page.heightMm) * 100}%` }}
              className="w-full border-t border-[#1d352a]/30 text-[7px] font-measure text-[#1d352a] pt-0.5 pl-0.5"
            >
              {cm % 2 === 0 ? cm : ""}
            </div>
          ))}
        </div>
      </>
    );
  };

  const renderOverlays = (forceShowSafeOnly = false) => {
    if (isPhoto && photoMetrics) {
      return (
        <>
          {!forceShowSafeOnly && ov.showRedZone && (
            <>
              <div className="absolute inset-0 border-[6px] border-[#ea580c]/25 pointer-events-none" />
              {photoMetrics.cropLossPercent >= 6 && settings.photoFitMode === "fill-crop" && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-full bg-[#ea580c] text-white px-3 py-1 text-[10px] font-bold flex items-center gap-1 whitespace-nowrap shadow-sm">
                  <Scissors className="size-3" />
                  <span>{photoMetrics.cropLossPercent}% edge crop</span>
                </div>
              )}
            </>
          )}
          {ov.showSafeArea && (
            <div
              style={{ top: "4.5%", bottom: "4.5%", left: "4.5%", right: "4.5%" }}
              className="absolute border border-dashed border-[#16a34a]/80 pointer-events-none"
            />
          )}
        </>
      );
    }

    return (
      <>
        {!forceShowSafeOnly && ov.showRedZone && (
          <>
            {zones.hardware.top > 0 && (
              <div
                style={{ height: pctY(zones.hardware.top) }}
                className="absolute top-0 inset-x-0 bg-[#dc2626]/14 border-b border-dashed border-[#dc2626]/70 pointer-events-none flex items-center justify-center"
              >
                {zones.hardware.top >= 4 && (
                  <span className="font-measure text-[8px] font-semibold text-[#991b1b] bg-white/90 px-1 rounded">
                    Top {formatUnit(zones.hardware.top, settings.measurementUnit)}
                  </span>
                )}
              </div>
            )}
            {zones.hardware.bottom > 0 && (
              <div
                style={{ height: pctY(zones.hardware.bottom) }}
                className="absolute bottom-0 inset-x-0 bg-[#dc2626]/18 border-t border-dashed border-[#dc2626]/80 pointer-events-none flex items-center justify-center"
              >
                <span className="font-measure text-[8.5px] font-semibold text-[#991b1b] bg-white/95 px-1.5 py-0.5 rounded">
                  Non-printable bottom ({formatUnit(zones.hardware.bottom, settings.measurementUnit)})
                </span>
              </div>
            )}
            {zones.hardware.left > 0 && (
              <div
                style={{ width: pctX(zones.hardware.left) }}
                className="absolute left-0 inset-y-0 bg-[#dc2626]/13 border-r border-dashed border-[#dc2626]/65 pointer-events-none"
              />
            )}
            {zones.hardware.right > 0 && (
              <div
                style={{ width: pctX(zones.hardware.right) }}
                className="absolute right-0 inset-y-0 bg-[#dc2626]/13 border-l border-dashed border-[#dc2626]/65 pointer-events-none"
              />
            )}
          </>
        )}

        {!forceShowSafeOnly &&
          ov.showBindingStrip &&
          zones.bindingGutterMm > 0 &&
          zones.bindingEdge === "corner" && (
            <div
              style={{
                width: pctX(zones.bindingHoleZoneMm + 4),
                height: pctY(zones.bindingHoleZoneMm + 4),
              }}
              className="absolute top-0 left-0 bg-[#ea580c]/22 border-r border-b border-[#ea580c] rounded-br-lg pointer-events-none flex items-center justify-center"
            >
              {ov.showHolesStaples && (
                <div className="w-4 h-1 bg-[#475569] -rotate-45 rounded-full" />
              )}
            </div>
          )}

        {!forceShowSafeOnly &&
          ov.showBindingStrip &&
          zones.bindingGutterMm > 0 &&
          zones.bindingEdge === "top" && (
            <div
              style={{ height: pctY(zones.bindingGutterMm) }}
              className="absolute top-0 inset-x-0 bg-[#ea580c]/18 border-b-2 border-[#ea580c]/85 pointer-events-none flex items-center justify-evenly px-6"
            >
              {ov.showHolesStaples &&
                (zones.bindingType === "spiral" || zones.bindingType === "comb") &&
                Array.from({ length: 12 }).map((_, i) => (
                  <div key={i} className="size-2 rounded-full bg-[#334155]/85 ring-1 ring-white" />
                ))}
            </div>
          )}

        {!forceShowSafeOnly &&
          ov.showBindingStrip &&
          zones.bindingGutterMm > 0 &&
          (zones.bindingEdge === "left" || zones.bindingEdge === "right") && (
            <div
              style={{ width: pctX(zones.bindingGutterMm) }}
              className={`absolute inset-y-0 ${
                zones.bindingEdge === "left"
                  ? "left-0 border-r-2 bg-gradient-to-r"
                  : "right-0 border-l-2 bg-gradient-to-l"
              } from-[#ea580c]/22 via-[#ea580c]/10 to-transparent border-[#ea580c]/85 pointer-events-none`}
            >
              {ov.showHolesStaples &&
                (zones.bindingType === "spiral" ||
                  zones.bindingType === "comb" ||
                  zones.bindingType === "ring") && (
                  <div className="h-full flex flex-col justify-evenly items-center py-4">
                    {Array.from({
                      length:
                        zones.bindingType === "ring"
                          ? 3
                          : zones.bindingType === "comb"
                            ? 11
                            : 16,
                    }).map((_, idx) => (
                      <div
                        key={idx}
                        style={{
                          width:
                            zones.bindingType === "spiral"
                              ? `${Math.max(5, settings.spiralHoleSizeMm * 1.4)}px`
                              : undefined,
                          height:
                            zones.bindingType === "spiral"
                              ? `${Math.max(5, settings.spiralHoleSizeMm * 1.4)}px`
                              : undefined,
                        }}
                        className={`${
                          zones.bindingType === "comb"
                            ? "w-2.5 h-1.5 rounded-[1px]"
                            : zones.bindingType === "ring"
                              ? "w-3 h-3 rounded-full"
                              : "rounded-full"
                        } bg-[#334155]/85 ring-1 ring-white`}
                      />
                    ))}
                  </div>
                )}

              {ov.showGutterShadow &&
                (zones.bindingType === "softbind" ||
                  zones.bindingType === "hardbind" ||
                  zones.bindingType === "saddle") && (
                  <div
                    className={`h-full w-full ${
                      zones.bindingEdge === "left"
                        ? "bg-gradient-to-r from-[#1d352a]/24 via-[#1d352a]/8 to-transparent"
                        : "bg-gradient-to-l from-[#1d352a]/24 via-[#1d352a]/8 to-transparent"
                    }`}
                  />
                )}
            </div>
          )}

        {ov.showSafeArea && (
          <div
            style={{
              top: pctY(zones.safeMargin.top),
              bottom: pctY(zones.safeMargin.bottom),
              left: pctX(zones.safeMargin.left),
              right: pctX(zones.safeMargin.right),
            }}
            className="absolute border border-dashed border-[#16a34a]/80 pointer-events-none"
          >
            <span className="absolute top-1 right-1 font-measure text-[8.5px] font-semibold text-[#15803d] bg-[#dcfce7]/95 px-1.5 py-0.5 rounded-xs">
              Safe area
            </span>
          </div>
        )}
      </>
    );
  };

  const renderSheetContent = (kind: "raw" | "fixed" | "blueprint") => {
    const isFixed = kind === "fixed";
    const isRaw = kind === "raw";
    return (
      <>
        <div
          className="w-full h-full flex items-center justify-center transition-[padding,filter,transform] duration-200"
          style={{
            padding: isFixed
              ? autoFixedPadding
              : isPhoto && settings.photoFitMode === "fit-border" && !isRaw
                ? "4.5%"
                : "0%",
            filter: isRaw ? "none" : computedFilter,
            transform:
              !isPhoto && !isRaw && (nudgeXPct !== 0 || nudgeYPct !== 0)
                ? `translate(${nudgeXPct}%, ${nudgeYPct}%)`
                : undefined,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={!isRaw && proofedDataUrl ? proofedDataUrl : page.previewDataUrl}
            alt={`Page ${page.pageNumber} ${kind}`}
            draggable={false}
            style={
              isPhoto && settings.photoFitMode === "fill-crop" && !isRaw
                ? { objectPosition: `${settings.photoPanX}% ${settings.photoPanY}%` }
                : undefined
            }
            className={`w-full h-full ${
              isPhoto
                ? !isRaw && settings.photoFitMode === "fill-crop"
                  ? "object-cover"
                  : "object-contain"
                : !isRaw && settings.scaleMode === "fill"
                  ? "object-cover"
                  : "object-contain"
            }`}
          />
        </div>

        {isPhoto && !isRaw && settings.photoFinish === "glossy" && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(125deg, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0.06) 36%, transparent 58%)",
            }}
          />
        )}
        {isPhoto && !isRaw && settings.photoFinish === "luster" && (
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "linear-gradient(135deg, rgba(255,255,255,0.12) 0%, transparent 50%)",
            }}
          />
        )}

        {!isPhoto && settings.stampPageNumbers && !isRaw && (
          <div
            style={{ bottom: pctY(zones.hardware.bottom + 3.5) }}
            className="absolute inset-x-0 flex justify-center pointer-events-none z-20"
          >
            <span className="font-measure text-[9px] font-semibold text-[#1d352a] bg-white/90 px-1.5 py-0.5 rounded">
              {page.pageNumber} / {totalPages}
            </span>
          </div>
        )}
      </>
    );
  };

  const modePills: { id: InspectorViewMode; label: string; icon: React.ReactNode }[] = [
    { id: "blueprint", label: "Blueprint", icon: <ScanLine className="size-3" /> },
    { id: "original", label: "Original", icon: <Eye className="size-3" /> },
    { id: "split", label: "Split Compare", icon: <SplitSquareHorizontal className="size-3" /> },
    { id: "side-by-side", label: "Side-by-Side", icon: <Columns2 className="size-3" /> },
  ];

  const baseMaxWidth =
    viewMode === "side-by-side"
      ? isFullscreen
        ? aspectRatio > 1.1
          ? 680
          : 540
        : aspectRatio > 1.1
          ? 560
          : 460
      : isFullscreen
        ? aspectRatio > 1.1
          ? 1240
          : 820
        : isPhoto && aspectRatio > 1.1
          ? 940
          : aspectRatio > 1.1
            ? 1060
            : 720;

  const sheetMaxWidthCss = isFullscreen
    ? `min(${baseMaxWidth}px, max(360px, calc((100vh - 185px) * ${aspectRatio.toFixed(4)})))`
    : viewMode === "side-by-side"
      ? `min(${baseMaxWidth}px, max(240px, calc((100vh - 250px) * ${aspectRatio.toFixed(4)})))`
      : `min(${baseMaxWidth}px, max(320px, calc((100vh - 235px) * ${aspectRatio.toFixed(4)})))`;

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-white flex flex-col overflow-hidden"
          : "sheet-card rounded-2xl overflow-hidden flex flex-col"
      }
    >
      <div className="px-4 py-2.5 border-b border-[#dce7d8] bg-[#fafcf8] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="inline-flex items-center gap-1.5 font-measure text-xs font-medium text-[#1d352a]">
            <Ruler className="size-3.5 text-[#16a34a] shrink-0" />
            <span>{formatDimsPair(page.widthMm, page.heightMm, settings.measurementUnit)}</span>
          </div>

          <span className="hidden sm:inline-block h-3.5 w-px bg-[#dce7d8]" aria-hidden="true" />

          {unifiedStatus.status === "blank" ? (
            <span className="text-xs font-semibold text-[#52685d]">
              {unifiedStatus.headline}
            </span>
          ) : unifiedStatus.status === "safe" ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803d]">
              <CheckCircle2 className="size-3.5 shrink-0" />
              <span>
                {isPhoto && photoMetrics
                  ? `${photoMetrics.effectiveDpi} / ${settings.photoTargetDpi} DPI · Ready`
                  : unifiedStatus.headline}
              </span>
            </span>
          ) : (
            <span
              title={unifiedStatus.headline}
              className={`inline-flex items-center gap-1 text-xs font-semibold min-w-0 ${
                unifiedStatus.status === "danger" ? "text-[#dc2626]" : "text-[#c2410c]"
              }`}
            >
              <AlertTriangle className="size-3.5 shrink-0" />
              <span className="leading-snug">{unifiedStatus.headline}</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#f1f5f9] border border-[#e2e8f0] p-0.5">
            {modePills.map((pill) => {
              const active = viewMode === pill.id;
              return (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setViewMode(pill.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    active
                      ? "bg-[#ea580c] text-white shadow-2xs"
                      : "text-[#475569] hover:text-[#1d352a] hover:bg-white/70"
                  }`}
                >
                  {pill.icon}
                  <span>{pill.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? "Minimize canvas" : "Expand canvas to full screen"}
            title={isFullscreen ? "Minimize (Esc)" : "Full screen canvas"}
            className={`size-8 rounded-full border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isFullscreen
                ? "bg-[#ea580c] border-[#ea580c] text-white hover:bg-[#f97316]"
                : "bg-white border-[#d6e4d3] text-[#475569] hover:border-[#ea580c] hover:text-[#ea580c]"
            }`}
          >
            {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
          </button>
        </div>
      </div>

      <div className="px-4 py-2 border-b border-[#e8f0e5] bg-white flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-1">
          <span className="font-semibold text-[#52685d] mr-1">Color &amp; Ink Proof:</span>
          {(
            [
              ["original", "Standard"],
              ["soft-proof", "CMYK Proof"],
              ["gamut-mask", "Gamut Mask"],
              ["tac-heatmap", "TAC Heatmap"],
              ["plate-c", "C"],
              ["plate-m", "M"],
              ["plate-y", "Y"],
              ["plate-k", "K"],
            ] as const
          ).map(([id, label]) => {
            const active = cmykMode === id;
            const plateColor =
              id === "plate-c"
                ? "bg-[#0284c7] text-white"
                : id === "plate-m"
                  ? "bg-[#db2777] text-white"
                  : id === "plate-y"
                    ? "bg-[#ca8a04] text-white"
                    : id === "plate-k"
                      ? "bg-[#334155] text-white"
                      : "bg-[#16a34a] text-white";
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCmykMode(id)}
                className={`px-2.5 py-0.5 rounded-full font-bold transition-colors cursor-pointer ${
                  active
                    ? plateColor
                    : "bg-[#f3f7f1] text-[#3d5448] hover:bg-[#e7f1e4]"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {cmykMode !== "original" && (
          <div className="flex items-center gap-1.5">
            <span className="text-[#52685d] font-medium">Profile:</span>
            <select
              aria-label="CMYK soft-proof profile"
              value={cmykProfileId}
              onChange={(e) => setCmykProfileId(e.target.value as CmykProfileId)}
              className="h-6 rounded-full border border-[#cde0ca] bg-[#f7faf5] px-2.5 text-[11px] font-semibold text-[#1d352a] focus:outline-none focus:border-[#16a34a]"
            >
              {CMYK_PROFILES.map((pr) => (
                <option key={pr.id} value={pr.id}>
                  {pr.shortName.includes("TAC")
                    ? pr.shortName
                    : `${pr.shortName} (${pr.maxTacPercent}% TAC)`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div
        ref={zoom.containerRef}
        {...zoom.panHandlers}
        className={`relative drafting-mat p-3 sm:p-4 flex flex-col items-center justify-center ${
          isFullscreen ? "flex-1 min-h-0" : "min-h-[540px]"
        } overflow-hidden select-none ${
          zoom.scale > 1 ? (zoom.isPanning ? "cursor-grabbing" : "cursor-grab") : ""
        }`}
      >
        <div className="w-full flex flex-wrap items-center justify-between gap-2 text-[11px] font-measure text-[#52685d] mb-4 z-10 pointer-events-none">
          <span>
            Target: {targetPaper.shortName} ·{" "}
            {isPhoto
              ? settings.photoFitMode === "fill-crop"
                ? "Borderless Fill"
                : "White Border"
              : `${settings.scaleMode.toUpperCase()}`}
            {!isPhoto && binding.visualType !== "none"
              ? ` · ${binding.shortName} (${zones.bindingEdge} ${formatUnit(zones.bindingGutterMm, settings.measurementUnit)})`
              : !isPhoto
                ? " · Unbound"
                : ""}
          </span>

          <div className="flex items-center gap-1.5">
            {!isPhoto && (effectiveNudgeX !== 0 || effectiveNudgeY !== 0) && (
              <span className="px-2 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]">
                Nudge {formatUnit(effectiveNudgeX, settings.measurementUnit, true)},{" "}
                {formatUnit(effectiveNudgeY, settings.measurementUnit, true)}
              </span>
            )}
            {settings.duplexMode !== "single" && !isPhoto && (
              <span className="px-2 py-0.5 rounded-full bg-white/95 border border-[#dce7d8] text-[#1d352a]">
                {page.pageNumber % 2 === 1 ? "Odd (front)" : "Even (back · mirrored)"}
              </span>
            )}
          </div>
        </div>

        <div style={zoom.transformStyle} className="w-full flex items-center justify-center">
          {(viewMode === "blueprint" || viewMode === "original") && (
            <div
              style={{ aspectRatio: `${aspectRatio}`, maxWidth: sheetMaxWidthCss }}
              className="relative w-full bg-white rounded-[4px] sheet-elevated overflow-hidden"
            >
              {viewMode === "blueprint" && renderRulers()}
              {renderSheetContent(viewMode === "original" ? "raw" : "blueprint")}
              {viewMode === "blueprint" && renderOverlays(false)}

              {isScanning && (
                <div className="absolute inset-0 bg-[#ecfdf3]/45 backdrop-blur-[1px] flex items-center justify-center z-30 pointer-events-none">
                  <div className="rounded-full bg-white border border-[#bbf7d0] text-[#15803d] px-4 py-1.5 font-measure text-xs font-bold shadow-md">
                    Measuring margins...
                  </div>
                </div>
              )}
            </div>
          )}

          {viewMode === "split" && (
            <div
              ref={splitFrameRef}
              data-no-pan="true"
              role="slider"
              tabIndex={0}
              aria-label="Drag divider to compare Original vs Auto-Fixed print layout"
              aria-valuemin={8}
              aria-valuemax={92}
              aria-valuenow={Math.round(splitPct)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  setSplitPct((p) => Math.max(8, p - 4));
                } else if (e.key === "ArrowRight") {
                  e.preventDefault();
                  setSplitPct((p) => Math.min(92, p + 4));
                }
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setIsDraggingSplit(true);
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                updateSplitFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (!isDraggingSplit) return;
                e.stopPropagation();
                updateSplitFromClientX(e.clientX);
              }}
              onPointerUp={(e) => {
                setIsDraggingSplit(false);
                if ((e.currentTarget as HTMLDivElement).hasPointerCapture(e.pointerId)) {
                  (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
                }
              }}
              style={{ aspectRatio: `${aspectRatio}`, maxWidth: sheetMaxWidthCss }}
              className="relative w-full bg-white rounded-[4px] sheet-elevated overflow-hidden cursor-ew-resize touch-none"
            >
              <div className="absolute inset-0 bg-white">
                {renderRulers()}
                {renderSheetContent("fixed")}
                {renderOverlays(true)}
              </div>

              <div
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                className="absolute inset-0 bg-white"
              >
                {renderRulers()}
                {renderSheetContent("raw")}
                {renderOverlays(false)}
              </div>

              <div
                style={{ left: `${splitPct}%` }}
                className="absolute inset-y-0 w-[2px] -ml-[1px] bg-[#ea580c] z-30 pointer-events-none"
              >
                <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-8 rounded-full bg-[#ea580c] text-white shadow-md flex items-center justify-center border-2 border-white">
                  <GripVertical className="size-3.5" />
                </div>
                <span className="absolute top-2.5 right-2.5 rounded-full bg-[#ea580c] text-white px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shadow-xs">
                  Original
                </span>
                <span className="absolute top-2.5 left-2.5 rounded-full bg-[#16a34a] text-white px-2 py-0.5 text-[10px] font-bold whitespace-nowrap shadow-xs">
                  Auto-Fixed
                </span>
              </div>
            </div>
          )}

          {viewMode === "side-by-side" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full max-w-[740px] items-start">
              <div className="space-y-2 flex flex-col items-center">
                <span className="font-measure text-[11px] font-bold text-[#9a3412] bg-[#fff5eb] border border-[#fdba74] px-3 py-0.5 rounded-full">
                  Original (Unmodified)
                </span>
                <div
                  style={{ aspectRatio: `${aspectRatio}`, maxWidth: sheetMaxWidthCss }}
                  className="relative w-full bg-white rounded-[4px] sheet-elevated overflow-hidden"
                >
                  {renderRulers()}
                  {renderSheetContent("raw")}
                  {renderOverlays(false)}
                </div>
              </div>

              <div className="space-y-2 flex flex-col items-center">
                <span className="font-measure text-[11px] font-bold text-[#15803d] bg-[#ecfdf3] border border-[#bbf7d0] px-3 py-0.5 rounded-full">
                  Auto-Fixed (Print-Ready)
                </span>
                <div
                  style={{ aspectRatio: `${aspectRatio}`, maxWidth: sheetMaxWidthCss }}
                  className="relative w-full bg-white rounded-[4px] sheet-elevated overflow-hidden"
                >
                  {renderRulers()}
                  {renderSheetContent("fixed")}
                  {renderOverlays(true)}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <StudioZoomBar
        percent={zoom.percent}
        onZoomOut={zoom.zoomOut}
        onZoomIn={zoom.zoomIn}
        onReset={zoom.resetZoom}
        hint={
          viewMode === "split"
            ? "Drag center handle to compare · Scroll to zoom"
            : zoom.scale > 1
              ? "Drag canvas to pan · Scroll to zoom"
              : "Scroll over canvas to zoom toward cursor"
        }
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((v) => !v)}
      />

      <div className="px-4 sm:px-5 py-3 border-t border-[#dce7d8] bg-[#fafcf8] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => onUpdateOverlays({ showRedZone: !ov.showRedZone })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
                ov.showRedZone
                  ? "bg-[#fef2f2] border-[#fca5a5] text-[#991b1b]"
                  : "bg-white border-[#dce7d8] text-[#64748b]"
              }`}
            >
              <span
                className={`size-3.5 rounded-[4px] border flex items-center justify-center ${
                  ov.showRedZone
                    ? "bg-[#dc2626] border-[#dc2626] text-white"
                    : "border-[#cbd5e1] bg-white"
                }`}
              >
                {ov.showRedZone && <Check className="size-2.5 stroke-[3]" />}
              </span>
              <span>{isPhoto ? "2% Overscan" : "May crop"}</span>
            </button>

            {!isPhoto && binding.visualType !== "none" && (
              <button
                type="button"
                onClick={() => onUpdateOverlays({ showBindingStrip: !ov.showBindingStrip })}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
                  ov.showBindingStrip
                    ? "bg-[#fff5eb] border-[#fdba74] text-[#9a3412]"
                    : "bg-white border-[#dce7d8] text-[#64748b]"
                }`}
              >
                <span
                  className={`size-3.5 rounded-[4px] border flex items-center justify-center ${
                    ov.showBindingStrip
                      ? "bg-[#ea580c] border-[#ea580c] text-white"
                      : "border-[#cbd5e1] bg-white"
                  }`}
                >
                  {ov.showBindingStrip && <Check className="size-2.5 stroke-[3]" />}
                </span>
                <span>Binding danger</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onUpdateOverlays({ showSafeArea: !ov.showSafeArea })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
                ov.showSafeArea
                  ? "bg-[#ecfdf3] border-[#86efac] text-[#15803d]"
                  : "bg-white border-[#dce7d8] text-[#64748b]"
              }`}
            >
              <span
                className={`size-3.5 rounded-[4px] border flex items-center justify-center ${
                  ov.showSafeArea
                    ? "bg-[#16a34a] border-[#16a34a] text-white"
                    : "border-[#cbd5e1] bg-white"
                }`}
              >
                {ov.showSafeArea && <Check className="size-2.5 stroke-[3]" />}
              </span>
              <span>Safe area</span>
            </button>

            <button
              type="button"
              onClick={() => onUpdateOverlays({ showRulerGuides: !ov.showRulerGuides })}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
                ov.showRulerGuides
                  ? "bg-[#fff5eb] border-[#fdba74] text-[#9a3412]"
                  : "bg-white border-[#dce7d8] text-[#64748b]"
              }`}
            >
              <span
                className={`size-3.5 rounded-[4px] border flex items-center justify-center ${
                  ov.showRulerGuides
                    ? "bg-[#ea580c] border-[#ea580c] text-white"
                    : "border-[#cbd5e1] bg-white"
                }`}
              >
                {ov.showRulerGuides && <Check className="size-2.5 stroke-[3]" />}
              </span>
              <span>cm Rulers</span>
            </button>
          </div>

          {pages.length > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Previous page"
                disabled={activePageIdx <= 0}
                onClick={() => onChangePageIdx(Math.max(0, activePageIdx - 1))}
                className="rounded-full"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <div className="flex items-center gap-1 text-xs font-measure text-[#1d352a]">
                <input
                  id="studio-jump-page"
                  name="jump-page"
                  type="number"
                  aria-label="Jump to page number"
                  min={1}
                  max={pages.length}
                  value={activePageIdx + 1}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (!Number.isNaN(n) && n >= 1 && n <= pages.length) {
                      onChangePageIdx(n - 1);
                    }
                  }}
                  className="w-11 h-7 rounded-lg border border-[#cde0ca] bg-white text-center font-semibold"
                />
                <span className="text-[#52685d]">of {pages.length}</span>
              </div>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Next page"
                disabled={activePageIdx >= pages.length - 1}
                onClick={() => onChangePageIdx(Math.min(pages.length - 1, activePageIdx + 1))}
                className="rounded-full"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>

        {page.hits.length > 0 && (
          <div className="rounded-xl bg-[#fff5eb] border border-[#fdba74] px-3.5 py-2 text-xs text-[#9a3412] flex items-start gap-2">
            <AlertTriangle className="size-4 text-[#ea580c] shrink-0 mt-0.5" />
            <span className="break-words min-w-0">
              <strong>Page {page.pageNumber}:</strong> {page.hits.map((h) => h.label).join(" · ")}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
