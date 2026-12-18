"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Ruler,
  Scissors,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { AnalyzedPage, PhotoMetrics } from "@/lib/preflight-engine";
import {
  computePageZonesMm,
  getBindingSpec,
  getPaperSpec,
  mmToCm,
  PrintSettings,
} from "@/lib/print-standards";
import { Button } from "@/components/ui/button";

interface PageInspectorProps {
  pages: AnalyzedPage[];
  settings: PrintSettings;
  isScanning: boolean;
  photoMetrics?: PhotoMetrics;
  activePageIdx: number;
  onChangePageIdx: (idx: number) => void;
}

export function PageInspector({
  pages,
  settings,
  isScanning,
  photoMetrics,
  activePageIdx,
  onChangePageIdx,
}: PageInspectorProps) {
  const [showOriginal, setShowOriginal] = useState(false);
  const [simulateFixed, setSimulateFixed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const page = pages[activePageIdx] ?? pages[0];
  if (!page) return null;

  const zones = computePageZonesMm(settings, page.pageNumber);
  const binding = getBindingSpec(settings.bindingId);
  const targetPaper = getPaperSpec(settings.paperSizeId);
  const ov = settings.overlays;

  const pctX = (mm: number) => `${Math.min(45, (mm / page.widthMm) * 100)}%`;
  const pctY = (mm: number) => `${Math.min(45, (mm / page.heightMm) * 100)}%`;

  const isPhoto = settings.mode === "photo" && Boolean(photoMetrics);
  const isBw = settings.colorMode === "bw" || settings.grayscalePreview;
  const aspectRatio = page.widthMm / page.heightMm;

  return (
    <div className="sheet-card rounded-2xl overflow-hidden flex flex-col">
      {/* Top Precision Bar */}
      <div className="px-4 sm:px-5 py-3 border-b border-[#dde3d7] bg-[#fbfcf8] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 font-measure text-xs font-medium text-[#0f1f18]">
            <Ruler className="size-3.5 text-[#15803d]" />
            <span>
              {page.widthMm} × {page.heightMm} mm
            </span>
            <span className="text-[#69786f]">
              ({mmToCm(page.widthMm)} × {mmToCm(page.heightMm)} cm)
            </span>
          </div>

          <span className="hidden sm:inline-block h-3.5 w-px bg-[#dde3d7]" aria-hidden="true" />

          {page.isBlank ? (
            <span className="text-xs font-semibold text-[#526058]">
              Page {page.pageNumber} is blank
            </span>
          ) : page.hits.length === 0 ? (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803d]">
              <CheckCircle2 className="size-3.5" />
              Page {page.pageNumber} safe
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#c2410c]">
              <AlertTriangle className="size-3.5" />
              {page.hits.length} risk zone{page.hits.length > 1 ? "s" : ""}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant={showOriginal ? "default" : "outline"}
            size="xs"
            onClick={() => {
              setShowOriginal((v) => !v);
              if (!showOriginal) setSimulateFixed(false);
            }}
          >
            {showOriginal ? "Showing original" : "Show original"}
          </Button>
          <Button
            type="button"
            variant={simulateFixed ? "default" : "outline"}
            size="xs"
            onClick={() => {
              setSimulateFixed((v) => !v);
              if (!simulateFixed) setShowOriginal(false);
            }}
            className={simulateFixed ? "bg-[#15803d] hover:bg-[#166534] text-white" : ""}
          >
            <Eye className="size-3" />
            <span>{simulateFixed ? "Auto-Fix on" : "Preview fix"}</span>
          </Button>
          <Button
            type="button"
            variant={zoomed ? "default" : "outline"}
            size="xs"
            onClick={() => setZoomed((v) => !v)}
            className="gap-1"
          >
            {zoomed ? <ZoomOut className="size-3" /> : <ZoomIn className="size-3" />}
            <span>{zoomed ? "160%" : "Zoom"}</span>
          </Button>
        </div>
      </div>

      {/* Drafting Blueprint Stage */}
      <div className="relative drafting-mat p-5 sm:p-7 flex flex-col items-center justify-center min-h-[470px] overflow-auto">
        <div className="w-full flex flex-wrap items-center justify-between gap-2 text-[11px] font-measure text-[#526058] mb-3.5">
          <span>
            Target: {targetPaper.shortName} · {settings.scaleMode.toUpperCase()}
            {settings.mode === "document" && binding.visualType !== "none"
              ? ` · ${binding.shortName} (${zones.bindingEdge} ${zones.bindingGutterMm} mm)`
              : " · Unbound"}
          </span>
          {settings.duplexMode !== "single" && settings.mode === "document" && (
            <span className="px-2 py-0.5 rounded bg-white/90 border border-[#dde3d7] text-[#0f1f18]">
              {page.pageNumber % 2 === 1 ? "Odd (front)" : "Even (back · mirrored)"}
            </span>
          )}
        </div>

        {/* Physical Paper Canvas (with optional 160% zoom + cm ruler guides) */}
        <div
          style={{
            aspectRatio: `${aspectRatio}`,
            width: zoomed ? "160%" : "100%",
            maxWidth: zoomed ? "700px" : "430px",
          }}
          className="relative bg-white rounded-[3px] sheet-elevated overflow-hidden select-none transition-[width,max-width] duration-200"
        >
          {/* Optional Top & Left Ruler Guides */}
          {ov.showRulerGuides && !showOriginal && (
            <>
              <div className="absolute top-0 inset-x-0 h-3.5 bg-white/90 border-b border-[#0f1f18]/25 z-20 flex pointer-events-none">
                {Array.from({ length: Math.ceil(page.widthMm / 10) }).map((_, cm) => (
                  <div
                    key={cm}
                    style={{ width: `${(10 / page.widthMm) * 100}%` }}
                    className="h-full border-l border-[#0f1f18]/35 text-[7px] font-measure text-[#0f1f18] pl-0.5"
                  >
                    {cm % 2 === 0 ? cm : ""}
                  </div>
                ))}
              </div>
              <div className="absolute left-0 inset-y-0 w-3.5 bg-white/90 border-r border-[#0f1f18]/25 z-20 flex flex-col pointer-events-none">
                {Array.from({ length: Math.ceil(page.heightMm / 10) }).map((_, cm) => (
                  <div
                    key={cm}
                    style={{ height: `${(10 / page.heightMm) * 100}%` }}
                    className="w-full border-t border-[#0f1f18]/35 text-[7px] font-measure text-[#0f1f18] pt-0.5 pl-0.5"
                  >
                    {cm % 2 === 0 ? cm : ""}
                  </div>
                ))}
              </div>
            </>
          )}

          <div
            className="w-full h-full flex items-center justify-center transition-[padding,filter] duration-200"
            style={{
              padding:
                simulateFixed && !isPhoto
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
                    )} ${pctY(zones.hardware.bottom + 4)} ${pctX(
                      Math.max(
                        zones.hardware.left + 3,
                        zones.bindingEdge === "left" ? zones.bindingGutterMm + 2 : 0
                      )
                    )}`
                  : simulateFixed && isPhoto && settings.photoFitMode === "fit-border"
                    ? "4%"
                    : "0%",
              filter: isBw ? "grayscale(100%)" : "none",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={page.previewDataUrl}
              alt={`Page ${page.pageNumber} print proof`}
              className={`w-full h-full ${
                isPhoto
                  ? settings.photoFitMode === "fill-crop"
                    ? "object-cover"
                    : "object-contain"
                  : settings.scaleMode === "fill"
                    ? "object-cover"
                    : "object-contain"
              }`}
            />
          </div>

          {isScanning && (
            <div className="absolute inset-0 bg-[#0f1f18]/12 flex items-center justify-center z-30 pointer-events-none">
              <div className="rounded-lg bg-[#0f1f18] text-white px-3 py-1.5 font-measure text-xs">
                Measuring edge distances...
              </div>
            </div>
          )}

          {/* Document Mode Overlays (controlled by all 7 Preview Overlay toggles!) */}
          {!isPhoto && !showOriginal && (
            <>
              {ov.showRedZone && (
                <>
                  <div
                    style={{ height: pctY(zones.hardware.top) }}
                    className="absolute top-0 inset-x-0 bg-[#dc2626]/16 border-b border-dashed border-[#dc2626]/70 pointer-events-none"
                  />
                  <div
                    style={{ height: pctY(zones.hardware.bottom) }}
                    className="absolute bottom-0 inset-x-0 bg-[#dc2626]/20 border-t border-dashed border-[#dc2626]/80 pointer-events-none flex items-center justify-center"
                  >
                    <span className="font-measure text-[9px] font-semibold text-[#991b1b] bg-white/92 px-1.5 py-0.5 rounded">
                      Non-printable ({zones.hardware.bottom} mm)
                    </span>
                  </div>
                  <div
                    style={{ width: pctX(zones.hardware.left) }}
                    className="absolute left-0 inset-y-0 bg-[#dc2626]/14 border-r border-dashed border-[#dc2626]/60 pointer-events-none"
                  />
                  <div
                    style={{ width: pctX(zones.hardware.right) }}
                    className="absolute right-0 inset-y-0 bg-[#dc2626]/14 border-l border-dashed border-[#dc2626]/60 pointer-events-none"
                  />
                </>
              )}

              {/* Binding Strip + Holes / Staples / Gutter Shadow */}
              {ov.showBindingStrip && zones.bindingGutterMm > 0 && zones.bindingEdge === "corner" && (
                <div
                  style={{
                    width: pctX(zones.bindingHoleZoneMm + 4),
                    height: pctY(zones.bindingHoleZoneMm + 4),
                  }}
                  className="absolute top-0 left-0 bg-[#ea580c]/24 border-r border-b border-[#ea580c] rounded-br-lg pointer-events-none flex items-center justify-center"
                >
                  {ov.showHolesStaples && (
                    <div className="w-4 h-1 bg-[#0f1f18] -rotate-45 rounded-full" />
                  )}
                </div>
              )}

              {ov.showBindingStrip && zones.bindingGutterMm > 0 && zones.bindingEdge === "top" && (
                <div
                  style={{ height: pctY(zones.bindingGutterMm) }}
                  className="absolute top-0 inset-x-0 bg-[#ea580c]/20 border-b-2 border-[#ea580c]/85 pointer-events-none flex items-center justify-evenly px-6"
                >
                  {ov.showHolesStaples &&
                    (zones.bindingType === "spiral" || zones.bindingType === "comb") &&
                    Array.from({ length: 12 }).map((_, i) => (
                      <div key={i} className="size-2 rounded-full bg-[#0f1f18]/80 ring-1 ring-white" />
                    ))}
                </div>
              )}

              {ov.showBindingStrip &&
                zones.bindingGutterMm > 0 &&
                (zones.bindingEdge === "left" || zones.bindingEdge === "right") && (
                  <div
                    style={{ width: pctX(zones.bindingGutterMm) }}
                    className={`absolute inset-y-0 ${
                      zones.bindingEdge === "left"
                        ? "left-0 border-r-2 bg-gradient-to-r"
                        : "right-0 border-l-2 bg-gradient-to-l"
                    } from-[#ea580c]/24 via-[#ea580c]/12 to-transparent border-[#ea580c]/85 pointer-events-none`}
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
                              } bg-[#0f1f18]/85 ring-1 ring-white`}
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
                              ? "bg-gradient-to-r from-[#0f1f18]/32 via-[#0f1f18]/12 to-transparent"
                              : "bg-gradient-to-l from-[#0f1f18]/32 via-[#0f1f18]/12 to-transparent"
                          }`}
                        />
                      )}
                  </div>
                )}
            </>
          )}

          {/* Photo Lab Overlays */}
          {isPhoto && photoMetrics && !showOriginal && ov.showRedZone && (
            <>
              <div className="absolute inset-0 border-[6px] border-[#ea580c]/25 pointer-events-none" />
              {photoMetrics.cropLossPercent >= 6 && settings.photoFitMode === "fill-crop" && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 rounded-md bg-[#ea580c] text-white px-2.5 py-1 text-[10px] font-semibold flex items-center gap-1 whitespace-nowrap">
                  <Scissors className="size-3" />
                  <span>{photoMetrics.cropLossPercent}% edge crop active</span>
                </div>
              )}
            </>
          )}

          {/* Safe Area Frame */}
          {ov.showSafeArea && !showOriginal && (
            <div
              style={{
                top: isPhoto ? "4%" : pctY(zones.safeMargin.top),
                bottom: isPhoto ? "4%" : pctY(zones.safeMargin.bottom),
                left: isPhoto ? "4%" : pctX(zones.safeMargin.left),
                right: isPhoto ? "4%" : pctX(zones.safeMargin.right),
              }}
              className="absolute border border-dashed border-[#15803d]/80 pointer-events-none"
            >
              <span className="absolute top-1 right-1 font-measure text-[9px] font-semibold text-[#14532d] bg-[#dcfce7]/95 px-1.5 py-0.5 rounded-xs">
                Safe area
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Controls + Per-Page Diagnostic Banner */}
      <div className="px-4 sm:px-5 py-3 border-t border-[#dde3d7] bg-[#fbfcf8] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3.5 text-[11px] text-[#4e5d55]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-[#dc2626]/30 border border-[#dc2626]" />
              May crop
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs bg-[#ea580c]/30 border border-[#ea580c]" />
              Binding danger
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-xs border border-dashed border-[#15803d] bg-[#dcfce7]" />
              Safe area
            </span>
          </div>

          {pages.length > 1 && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Previous page"
                disabled={activePageIdx <= 0}
                onClick={() => onChangePageIdx(Math.max(0, activePageIdx - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
              <div className="flex items-center gap-1 text-xs font-measure text-[#0f1f18]">
                <input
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
                  className="w-11 h-7 rounded-md border border-[#cdd5c7] bg-white text-center font-semibold"
                />
                <span className="text-[#526058]">of {pages.length}</span>
              </div>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Next page"
                disabled={activePageIdx >= pages.length - 1}
                onClick={() => onChangePageIdx(Math.min(pages.length - 1, activePageIdx + 1))}
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          )}
        </div>

        {/* Active Page Callout Banner */}
        {page.hits.length > 0 && (
          <div className="rounded-lg bg-[#fff7f0] border border-[#f5d0b5] px-3 py-2 text-xs text-[#9a3412] flex items-start gap-2">
            <AlertTriangle className="size-4 text-[#ea580c] shrink-0 mt-0.5" />
            <span>
              <strong>Page {page.pageNumber}:</strong> {page.hits.map((h) => h.label).join(" · ")}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
