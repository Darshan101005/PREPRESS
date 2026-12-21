"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileText,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { AnalyzedPage } from "@/lib/preflight-engine";
import {
  BOOK_COVER_COLORS,
  COLOR_SIMULATIONS,
  formatUnit,
  getBindingSpec,
  PAPER_STOCKS,
  PrintSettings,
} from "@/lib/print-standards";
import { useCanvasZoom } from "@/hooks/use-canvas-zoom";
import { StudioZoomBar } from "./studio-zoom-bar";
import { Button } from "@/components/ui/button";

interface BoundBook3DProps {
  pages: AnalyzedPage[];
  totalPages: number;
  spineMm?: number;
  settings: PrintSettings;
  activePageIdx: number;
  onChangePageIdx: (idx: number) => void;
  onChangeCoverColor: (colorId: string) => void;
}

export function BoundBook3D({
  pages,
  totalPages,
  spineMm: spineMmProp,
  settings,
  activePageIdx,
  onChangePageIdx,
  onChangeCoverColor,
}: BoundBook3DProps) {
  const [spreadMode, setSpreadMode] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dragStartX, setDragStartX] = useState<number | null>(null);
  const [flipState, setFlipState] = useState<{
    dir: "next" | "prev";
    turning: boolean;
    frontPage: AnalyzedPage | null;
    backPage: AnalyzedPage | null;
  } | null>(null);

  const zoom = useCanvasZoom({ min: 0.6, max: 2.8, step: 0.2, initialScale: 1 });
  const { resetZoom } = zoom;
  const firstPagePreview = pages[0]?.previewDataUrl;
  const flipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    resetZoom();
    if (flipTimerRef.current) {
      clearTimeout(flipTimerRef.current);
      flipTimerRef.current = null;
    }
    setFlipState(null);
  }, [firstPagePreview, isFullscreen, spreadMode, pages.length, resetZoom]);

  useEffect(() => {
    return () => {
      if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    };
  }, []);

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

  const binding = getBindingSpec(settings.bindingId);
  const stock = PAPER_STOCKS.find((s) => s.id === settings.paperStockId) ?? PAPER_STOCKS[1];
  const coverColor =
    BOOK_COVER_COLORS.find((c) => c.id === settings.bookCoverColorId) ?? BOOK_COVER_COLORS[0];
  const simSpec =
    COLOR_SIMULATIONS.find((c) => c.id === settings.colorSimulation) ?? COLOR_SIMULATIONS[0];

  const isBw = settings.colorMode === "bw" || settings.grayscalePreview;
  const pageFilter = isBw
    ? simSpec.id === "laser-bw" || simSpec.id === "photocopy"
      ? simSpec.cssFilter
      : "grayscale(100%)"
    : simSpec.cssFilter;

  const isSinglePageDoc = totalPages === 1 || pages.length === 1;

  let leftPage: AnalyzedPage | null = null;
  let rightPage: AnalyzedPage | null = null;

  if (spreadMode) {
    if (isSinglePageDoc) {
      leftPage = null;
      rightPage = pages[0] ?? null;
    } else if (activePageIdx === 0) {
      leftPage = null;
      rightPage = pages[0] ?? null;
    } else {
      const evenIdx = activePageIdx % 2 === 1 ? activePageIdx : activePageIdx - 1;
      leftPage = pages[evenIdx] ?? null;
      rightPage = pages[evenIdx + 1] ?? null;
    }
  } else {
    rightPage = pages[activePageIdx] ?? pages[0] ?? null;
  }

  const refPage = rightPage ?? leftPage ?? pages[0];
  const pageAspect = refPage ? refPage.widthMm / refPage.heightMm : 210 / 297;
  const isLandscape = pageAspect > 1.05;

  const physicalSheets =
    settings.duplexMode !== "single" ? Math.ceil(totalPages / 2) : totalPages;
  const spineMm =
    spineMmProp !== undefined
      ? spineMmProp
      : Math.max(0.4, Number((physicalSheets * stock.mmPerSheet).toFixed(1)));

  const canFlipPrev = spreadMode
    ? !isSinglePageDoc && activePageIdx > 0
    : activePageIdx > 0;
  const canFlipNext = spreadMode
    ? !isSinglePageDoc && (rightPage ? rightPage.pageNumber < pages.length : false)
    : activePageIdx < pages.length - 1;

  const triggerAnimatedFlip = (dir: "next" | "prev") => {
    if (flipState) return;
    if (dir === "next" && !canFlipNext) return;
    if (dir === "prev" && !canFlipPrev) return;

    const targetIdx =
      dir === "next"
        ? spreadMode
          ? activePageIdx === 0
            ? 1
            : Math.min(pages.length - 1, (leftPage ? leftPage.pageNumber - 1 : 0) + 2)
          : Math.min(pages.length - 1, activePageIdx + 1)
        : spreadMode
          ? activePageIdx <= 2
            ? 0
            : Math.max(0, (leftPage ? leftPage.pageNumber - 1 : 0) - 2)
          : Math.max(0, activePageIdx - 1);

    const frontP = dir === "next" ? rightPage : leftPage;
    const backP = dir === "next" ? pages[targetIdx] ?? null : pages[targetIdx] ?? null;

    setFlipState({ dir, turning: false, frontPage: frontP, backPage: backP });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setFlipState((prev) => (prev ? { ...prev, turning: true } : null));
      });
    });

    if (flipTimerRef.current) clearTimeout(flipTimerRef.current);
    flipTimerRef.current = setTimeout(() => {
      flipTimerRef.current = null;
      onChangePageIdx(targetIdx);
      setFlipState(null);
    }, 440);
  };

  const hasBindingWarning =
    (leftPage?.hasBindingCollision ?? false) || (rightPage?.hasBindingCollision ?? false);
  const showBoardCover =
    binding.visualType === "hardbind" || binding.visualType === "softbind";

  const sheetWidthClass = isLandscape
    ? spreadMode
      ? "w-[220px] sm:w-[290px]"
      : "w-[290px] sm:w-[420px]"
    : spreadMode
      ? "w-[175px] sm:w-[255px]"
      : "w-[230px] sm:w-[320px]";

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-white flex flex-col overflow-hidden"
          : "sheet-card rounded-2xl overflow-hidden flex flex-col"
      }
    >
      <div className="px-4 sm:px-5 py-3 border-b border-[#dce7d8] bg-[#fafcf8] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1d352a]">
          <BookOpen className="size-4 text-[#16a34a] shrink-0" />
          <span>
            {isSinglePageDoc
              ? "1-Page Sheet (Right Recto)"
              : spreadMode
                ? leftPage && rightPage
                  ? `Pages ${leftPage.pageNumber}–${rightPage.pageNumber} of ${totalPages}`
                  : rightPage
                    ? `Cover / Page ${rightPage.pageNumber} of ${totalPages}`
                    : `Page ${leftPage?.pageNumber ?? 1} of ${totalPages}`
                : `Page ${rightPage?.pageNumber ?? 1} of ${totalPages}`}
          </span>
          <span className="text-[#52685d] font-measure font-normal">
            · {binding.shortName} · {stock.gsm} gsm · Spine ≈
            {formatUnit(spineMm, settings.measurementUnit)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {showBoardCover && (
            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-white border border-[#dce7d8]">
              <span className="text-[10px] font-bold text-[#52685d] pl-1">Cover:</span>
              {BOOK_COVER_COLORS.map((col) => {
                const active = settings.bookCoverColorId === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    title={col.label}
                    aria-label={`Select ${col.label} cover`}
                    onClick={() => onChangeCoverColor(col.id)}
                    style={{ backgroundColor: col.hex }}
                    className={`size-4.5 rounded-full border transition-transform cursor-pointer ${
                      active
                        ? "ring-2 ring-[#ea580c] ring-offset-1 border-white scale-110"
                        : "border-white/80 hover:scale-105"
                    }`}
                  />
                );
              })}
            </div>
          )}

          <Button
            variant="outline"
            size="xs"
            onClick={() => setSpreadMode((v) => !v)}
            className="rounded-full gap-1.5"
          >
            {spreadMode ? <FileText className="size-3.5" /> : <BookOpen className="size-3.5" />}
            <span>{spreadMode ? "Single page" : "Open spread"}</span>
          </Button>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
            aria-label={isFullscreen ? "Minimize 3D book" : "Expand 3D book to full screen"}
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

      <div
        ref={zoom.containerRef}
        {...zoom.panHandlers}
        onPointerDown={(e) => {
          zoom.panHandlers.onPointerDown(e);
          if (zoom.scale <= 1) setDragStartX(e.clientX);
        }}
        onPointerUp={(e) => {
          zoom.panHandlers.onPointerUp();
          if (dragStartX === null) return;
          const delta = e.clientX - dragStartX;
          setDragStartX(null);
          if (delta < -42) triggerAnimatedFlip("next");
          else if (delta > 42) triggerAnimatedFlip("prev");
        }}
        className={`relative ${
          isFullscreen ? "flex-1 min-h-0" : "min-h-[520px]"
        } bg-gradient-to-br from-[#ecf4ea] via-[#f6faf4] to-[#fff4e8] flex flex-col items-center justify-center p-6 sm:p-8 select-none overflow-hidden ${
          zoom.scale > 1
            ? zoom.isPanning
              ? "cursor-grabbing"
              : "cursor-grab"
            : "cursor-grab active:cursor-grabbing"
        }`}
        style={{ perspective: "1600px" }}
      >
        <div style={zoom.transformStyle} className="flex flex-col items-center">
          <div
            style={{
              transform: "rotateX(5deg)",
              transformStyle: "preserve-3d",
              backgroundColor: showBoardCover ? coverColor.hex : undefined,
              borderColor: showBoardCover ? coverColor.border : undefined,
            }}
            className={`relative flex items-stretch ${
              showBoardCover
                ? "p-2.5 rounded-lg border-2 shadow-[0_28px_52px_rgba(29,53,42,0.22)]"
                : "shadow-[0_24px_46px_rgba(29,53,42,0.16)]"
            }`}
          >
            {spreadMode && (
              <div
                onClick={() => canFlipPrev && triggerAnimatedFlip("prev")}
                style={{
                  aspectRatio: `${pageAspect}`,
                  borderRight: "1px solid #d4e0d2",
                  boxShadow: "-5px 0 0 #ebf2e8, -8px 0 0 #d8e4d4",
                }}
                className={`relative ${sheetWidthClass} bg-white overflow-hidden ${
                  canFlipPrev ? "cursor-pointer" : ""
                }`}
              >
                {leftPage ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={leftPage.previewDataUrl}
                      alt={`Page ${leftPage.pageNumber}`}
                      draggable={false}
                      style={{ filter: pageFilter, imageRendering: "auto" }}
                      className="w-full h-full object-contain"
                    />
                    {settings.overlays.showGutterShadow &&
                      binding.visualType !== "none" &&
                      binding.visualType !== "spiral" && (
                        <div className="absolute inset-y-0 right-0 w-9 bg-gradient-to-l from-[#1d352a]/20 via-[#1d352a]/7 to-transparent pointer-events-none" />
                      )}
                    <span className="absolute bottom-2 left-2 font-measure text-[9px] bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-semibold px-1.5 py-0.5 rounded">
                      p.{leftPage.pageNumber}
                    </span>
                  </>
                ) : (
                  <div className="w-full h-full bg-[#f5f8f3] flex flex-col items-center justify-center text-center p-4">
                    <span className="font-measure text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                      {isSinglePageDoc ? "Empty Left Side" : "Inside Cover"}
                    </span>
                    <span className="text-[11px] text-[#94a3b8] mt-1 max-w-[140px]">
                      {isSinglePageDoc
                        ? "Single-page document opens on the right"
                        : "First page starts on the right"}
                    </span>
                  </div>
                )}
              </div>
            )}

            {spreadMode && binding.visualType === "spiral" && (
              <div className="relative w-3 bg-[#e2ece0] flex flex-col justify-evenly items-center py-3 z-20">
                {Array.from({ length: 15 }).map((_, i) => (
                  <div
                    key={i}
                    className="w-6 h-2 rounded-full border border-[#94a3b8] bg-gradient-to-r from-[#cbd5e1] via-white to-[#94a3b8] shadow-xs"
                  />
                ))}
              </div>
            )}

            {!spreadMode && binding.visualType === "spiral" && (
              <div className="absolute -left-3 inset-y-3 flex flex-col justify-evenly z-20 pointer-events-none">
                {Array.from({ length: 15 }).map((_, i) => (
                  <div
                    key={i}
                    className="w-6 h-2 rounded-full border border-[#94a3b8] bg-gradient-to-r from-[#cbd5e1] via-white to-[#94a3b8] shadow-xs"
                  />
                ))}
              </div>
            )}

            <div
              onClick={() => canFlipNext && triggerAnimatedFlip("next")}
              style={{
                aspectRatio: `${pageAspect}`,
                boxShadow: "5px 0 0 #ebf2e8, 8px 0 0 #d8e4d4",
              }}
              className={`relative ${sheetWidthClass} bg-white overflow-hidden ${
                canFlipNext ? "cursor-pointer" : ""
              }`}
            >
              {rightPage ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={rightPage.previewDataUrl}
                    alt={`Page ${rightPage.pageNumber}`}
                    draggable={false}
                    style={{ filter: pageFilter, imageRendering: "auto" }}
                    className="w-full h-full object-contain"
                  />
                  {settings.overlays.showGutterShadow &&
                    binding.visualType !== "none" &&
                    binding.visualType !== "spiral" && (
                      <div className="absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-[#1d352a]/20 via-[#1d352a]/7 to-transparent pointer-events-none" />
                    )}
                  <span className="absolute bottom-2 right-2 font-measure text-[9px] bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-semibold px-1.5 py-0.5 rounded">
                    p.{rightPage.pageNumber}
                  </span>
                </>
              ) : (
                <div className="w-full h-full bg-[#f5f8f3] flex items-center justify-center text-xs text-[#94a3b8] font-measure">
                  Back Cover / Blank
                </div>
              )}
            </div>

            {flipState && spreadMode && (
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  top: showBoardCover ? "10px" : "0px",
                  bottom: showBoardCover ? "10px" : "0px",
                  left: flipState.dir === "next" ? "50%" : showBoardCover ? "10px" : "0px",
                  width: showBoardCover ? "calc(50% - 10px)" : "50%",
                  transformOrigin: flipState.dir === "next" ? "left center" : "right center",
                  transformStyle: "preserve-3d",
                  transform:
                    flipState.dir === "next"
                      ? flipState.turning
                        ? "rotateY(-180deg)"
                        : "rotateY(0deg)"
                      : flipState.turning
                        ? "rotateY(180deg)"
                        : "rotateY(0deg)",
                  transition: "transform 430ms cubic-bezier(0.22, 1, 0.36, 1)",
                  zIndex: 30,
                  pointerEvents: "none",
                }}
              >
                <div
                  style={{ backfaceVisibility: "hidden" }}
                  className="absolute inset-0 bg-white shadow-[0_12px_28px_rgba(29,53,42,0.22)] overflow-hidden"
                >
                  {flipState.frontPage && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={flipState.frontPage.previewDataUrl}
                      alt=""
                      style={{ filter: pageFilter }}
                      className="w-full h-full object-contain"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-[#1d352a]/12 via-transparent to-[#1d352a]/8" />
                </div>

                <div
                  style={{
                    backfaceVisibility: "hidden",
                    transform: "rotateY(180deg)",
                  }}
                  className="absolute inset-0 bg-white shadow-[0_12px_28px_rgba(29,53,42,0.22)] overflow-hidden"
                >
                  {flipState.backPage && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={flipState.backPage.previewDataUrl}
                      alt=""
                      style={{ filter: pageFilter }}
                      className="w-full h-full object-contain"
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <StudioZoomBar
        percent={zoom.percent}
        onZoomOut={zoom.zoomOut}
        onZoomIn={zoom.zoomIn}
        onReset={zoom.resetZoom}
        hint="Click left/right page or drag sideways to flip · Scroll to zoom"
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((v) => !v)}
      />

      <div className="px-4 sm:px-5 py-3 border-t border-[#dce7d8] bg-[#fafcf8] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={!canFlipPrev || Boolean(flipState)}
            onClick={() => triggerAnimatedFlip("prev")}
            className="rounded-full gap-1 pressable"
          >
            <ChevronLeft className="size-4" />
            Flip back
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!canFlipNext || Boolean(flipState)}
            onClick={() => triggerAnimatedFlip("next")}
            className="rounded-full gap-1 pressable"
          >
            Flip page
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {hasBindingWarning && binding.visualType !== "none" && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9a3412]">
            <AlertTriangle className="size-3.5 text-[#ea580c] shrink-0" />
            Content sits inside {formatUnit(settings.bindingMarginMm, settings.measurementUnit)}{" "}
            {binding.shortName} spine on this spread
          </span>
        )}
      </div>
    </div>
  );
}
