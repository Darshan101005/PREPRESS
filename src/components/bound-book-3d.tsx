"use client";

import React, { useState } from "react";
import { AlertTriangle, BookOpen, ChevronLeft, ChevronRight, FileText } from "lucide-react";
import { AnalyzedPage } from "@/lib/preflight-engine";
import { getBindingSpec, PrintSettings } from "@/lib/print-standards";
import { Button } from "@/components/ui/button";

interface BoundBook3DProps {
  pages: AnalyzedPage[];
  settings: PrintSettings;
  activePageIdx: number;
  onChangePageIdx: (idx: number) => void;
}

export function BoundBook3D({
  pages,
  settings,
  activePageIdx,
  onChangePageIdx,
}: BoundBook3DProps) {
  const [spreadMode, setSpreadMode] = useState(true);
  const [dragStartX, setDragStartX] = useState<number | null>(null);

  const binding = getBindingSpec(settings.bindingId);
  const isBw = settings.colorMode === "bw" || settings.grayscalePreview;

  const leftIdx = spreadMode ? Math.floor(activePageIdx / 2) * 2 : activePageIdx;
  const rightIdx = spreadMode ? leftIdx + 1 : -1;
  const leftPage = pages[leftIdx];
  const rightPage = rightIdx >= 0 && rightIdx < pages.length ? pages[rightIdx] : null;
  const thicknessMm = Math.max(0.4, Number((pages.length * 0.11).toFixed(1)));

  const flipPrev = () => {
    const step = spreadMode ? 2 : 1;
    onChangePageIdx(Math.max(0, leftIdx - step));
  };

  const flipNext = () => {
    const step = spreadMode ? 2 : 1;
    onChangePageIdx(Math.min(pages.length - 1, leftIdx + step));
  };

  const hasBindingWarning =
    (leftPage?.hasBindingCollision ?? false) || (rightPage?.hasBindingCollision ?? false);

  return (
    <div className="sheet-card rounded-2xl overflow-hidden flex flex-col">
      <div className="px-4 sm:px-5 py-3 border-b border-[#dce7d8] bg-[#f7faf5] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#1d352a]">
          <BookOpen className="size-4 text-[#16a34a]" />
          <span>
            {spreadMode && rightPage
              ? `Pages ${leftPage.pageNumber}–${rightPage.pageNumber} of ${pages.length}`
              : `Page ${leftPage?.pageNumber ?? 1} of ${pages.length}`}
          </span>
          <span className="text-[#52685d] font-measure font-normal">
            · {binding.shortName} · ≈{thicknessMm} mm thick
          </span>
        </div>

        <Button
          variant="outline"
          size="xs"
          onClick={() => setSpreadMode((v) => !v)}
          className="gap-1.5"
        >
          {spreadMode ? <FileText className="size-3.5" /> : <BookOpen className="size-3.5" />}
          <span>{spreadMode ? "Single page" : "Open spread"}</span>
        </Button>
      </div>

      {/* Bright Sunlit Linen Studio Stage (Zero Dark Black!) */}
      <div
        onPointerDown={(e) => setDragStartX(e.clientX)}
        onPointerUp={(e) => {
          if (dragStartX === null) return;
          const delta = e.clientX - dragStartX;
          setDragStartX(null);
          if (delta < -42) flipNext();
          else if (delta > 42) flipPrev();
        }}
        className="relative min-h-[450px] bg-gradient-to-br from-[#ecf4ea] via-[#f6faf4] to-[#fff4e8] flex flex-col items-center justify-center p-6 sm:p-10 select-none cursor-grab active:cursor-grabbing overflow-hidden"
        style={{ perspective: "1300px" }}
      >
        <div
          style={{
            transform: "rotateX(7deg) rotateY(-5deg)",
            transformStyle: "preserve-3d",
            transition: "transform 280ms var(--ease-out)",
          }}
          className={`relative flex items-stretch ${
            binding.visualType === "hardbind"
              ? "p-2.5 rounded-md bg-[#16a34a] border-2 border-[#15803d] shadow-[0_28px_52px_rgba(29,53,42,0.22)]"
              : "shadow-[0_26px_48px_rgba(29,53,42,0.18)]"
          }`}
        >
          {/* Left Page */}
          {leftPage && (
            <div
              className="relative w-[170px] sm:w-[235px] aspect-[210/297] bg-white overflow-hidden"
              style={{
                borderRight: spreadMode ? "1px solid #d4e0d2" : undefined,
                boxShadow: !spreadMode
                  ? "6px 0 0 #eef4eb, 9px 0 0 #dce7d8, 12px 0 0 #cbd9c6"
                  : "-5px 0 0 #ebf2e8, -8px 0 0 #d8e4d4",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={leftPage.previewDataUrl}
                alt={`Page ${leftPage.pageNumber}`}
                draggable={false}
                className={`w-full h-full object-contain ${isBw ? "grayscale" : ""}`}
              />
              {settings.overlays.showGutterShadow &&
                binding.visualType !== "none" &&
                binding.visualType !== "spiral" && (
                  <div
                    className={`absolute inset-y-0 ${
                      spreadMode
                        ? "right-0 w-9 bg-gradient-to-l"
                        : "left-0 w-9 bg-gradient-to-r"
                    } from-[#1d352a]/22 via-[#1d352a]/8 to-transparent pointer-events-none`}
                  />
                )}
              <span className="absolute bottom-2 left-2 font-measure text-[9px] bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-semibold px-1.5 py-0.5 rounded">
                p.{leftPage.pageNumber}
              </span>
            </div>
          )}

          {/* Center Silver Spiral Coils */}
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

          {/* Right Facing Page */}
          {spreadMode && (
            <div
              className="relative w-[170px] sm:w-[235px] aspect-[210/297] bg-white overflow-hidden"
              style={{
                boxShadow: "5px 0 0 #ebf2e8, 8px 0 0 #d8e4d4",
              }}
            >
              {rightPage ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={rightPage.previewDataUrl}
                    alt={`Page ${rightPage.pageNumber}`}
                    draggable={false}
                    className={`w-full h-full object-contain ${isBw ? "grayscale" : ""}`}
                  />
                  {settings.overlays.showGutterShadow &&
                    binding.visualType !== "none" &&
                    binding.visualType !== "spiral" && (
                      <div className="absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-[#1d352a]/22 via-[#1d352a]/8 to-transparent pointer-events-none" />
                    )}
                  <span className="absolute bottom-2 right-2 font-measure text-[9px] bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-semibold px-1.5 py-0.5 rounded">
                    p.{rightPage.pageNumber}
                  </span>
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#f7faf5] text-xs text-[#52685d] font-measure">
                  Back Cover / Blank
                </div>
              )}
            </div>
          )}
        </div>

        <p className="mt-6 font-measure text-[11px] text-[#52685d] bg-white/85 px-3 py-1 rounded-full border border-[#dce7d8]">
          Drag sideways or use controls below to flip through bound pages
        </p>
      </div>

      <div className="px-4 sm:px-5 py-3 border-t border-[#dce7d8] bg-[#f7faf5] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={leftIdx <= 0}
            onClick={flipPrev}
            className="gap-1 pressable"
          >
            <ChevronLeft className="size-4" />
            Flip back
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={spreadMode ? leftIdx + 2 >= pages.length : leftIdx + 1 >= pages.length}
            onClick={flipNext}
            className="gap-1 pressable"
          >
            Flip page
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {hasBindingWarning && binding.visualType !== "none" && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#c2410c]">
            <AlertTriangle className="size-3.5 shrink-0" />
            Content sits inside {settings.bindingMarginMm} mm {binding.shortName} spine on this spread
          </span>
        )}
      </div>
    </div>
  );
}
