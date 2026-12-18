"use client";

import React, { useRef, useState } from "react";
import { GripVertical, Upload } from "lucide-react";

interface HeroProofSpecimenProps {
  onDropFile: (file: File) => void;
  isAnalyzing: boolean;
}

/**
 * Signature Hero Moment:
 * A physical A4 proof sheet with a real-time clip-path comparison slider
 * showing Raw Misprint Traps (left) vs Prepress Auto-Fixed Print-Ready Layout (right),
 * which also doubles as a live drop target for any PDF, Word (.docx), or Photo.
 */
export function HeroProofSpecimen({
  onDropFile,
  isAnalyzing,
}: HeroProofSpecimenProps) {
  const [splitPct, setSplitPct] = useState(52);
  const [isDraggingSlider, setIsDraggingSlider] = useState(false);
  const [isFileHover, setIsFileHover] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);

  const updateSplitFromClientX = (clientX: number) => {
    if (!frameRef.current) return;
    const rect = frameRef.current.getBoundingClientRect();
    const raw = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(12, Math.min(88, raw)));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsFileHover(true);
      }}
      onDragLeave={() => setIsFileHover(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsFileHover(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onDropFile(f);
      }}
      className="relative rounded-2xl drafting-mat p-4 sm:p-6 border border-[#d6ddd0] select-none"
    >
      {/* Top Millimeter Measurement Strip */}
      <div className="flex items-center justify-between text-[11px] font-measure text-[#4e5d55] mb-3 px-1">
        <span>ISO A4 · 210 × 297 mm</span>
        <span className="hidden sm:inline">Drag divider to inspect Auto-Fix</span>
        <span>300 DPI</span>
      </div>

      {/* Physical Paper Stack Container */}
      <div className="relative mx-auto max-w-[440px]">
        {/* Second stacked archival sheet underneath for physical paper depth */}
        <div
          aria-hidden="true"
          className="absolute inset-0 translate-x-2 translate-y-2 rounded-[4px] bg-[#eceee6] border border-[#d4dbce]"
        />

        {/* Interactive Split-Proof A4 Sheet */}
        <div
          ref={frameRef}
          role="slider"
          tabIndex={0}
          aria-label="Compare raw unchecked print risks and Prepress Auto-Fixed sheet"
          aria-valuemin={12}
          aria-valuemax={88}
          aria-valuenow={Math.round(splitPct)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setSplitPct((p) => Math.max(12, p - 4));
            } else if (e.key === "ArrowRight") {
              e.preventDefault();
              setSplitPct((p) => Math.min(88, p + 4));
            }
          }}
          onPointerDown={(e) => {
            setIsDraggingSlider(true);
            (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
            updateSplitFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!isDraggingSlider) return;
            updateSplitFromClientX(e.clientX);
          }}
          onPointerUp={(e) => {
            setIsDraggingSlider(false);
            if ((e.currentTarget as HTMLDivElement).hasPointerCapture(e.pointerId)) {
              (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
            }
          }}
          className="relative aspect-[210/274] w-full rounded-[4px] bg-white sheet-elevated overflow-hidden cursor-ew-resize touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#15803d]"
        >
          {/* LAYER A (Base): PRINT-PROOF AUTO-FIXED SHEET (Right side visible) */}
          <div className="absolute inset-0 bg-white">
            {/* Clean 15 mm Spiral Binding Zone on Left (Text sits safely clear of holes!) */}
            <div className="absolute inset-y-0 left-0 w-[11%] bg-[#ecfdf3]/60 border-r border-dashed border-[#15803d]/50 flex flex-col justify-evenly items-center py-4">
              {Array.from({ length: 13 }).map((_, i) => (
                <span
                  key={i}
                  className="size-2 rounded-full bg-[#e4e8df] border border-[#a7b5a5]"
                />
              ))}
            </div>

            {/* Safe Green Registration Margin Frame */}
            <div className="absolute top-[6%] bottom-[8.5%] left-[13.5%] right-[6.5%] border border-dashed border-[#15803d]/55 pointer-events-none" />

            {/* Cleanly Shifted Document Content */}
            <div className="absolute top-[9%] bottom-[10%] left-[16.5%] right-[9.5%] flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#dde3d7] pb-2">
                  <span className="text-[11px] sm:text-xs font-bold tracking-tight text-[#0f1f18]">
                    Structural Load Analysis Report
                  </span>
                  <span className="font-measure text-[9px] text-[#15803d] bg-[#dcfce7] px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                    Safe · 15 mm
                  </span>
                </div>

                <div className="space-y-1.5 text-[9px] sm:text-[10px] leading-[1.55] text-[#28362e]">
                  <p>
                    1. Executive Findings: All body text clears the 15 mm spiral punch zone with zero letter perforation across odd and even pages.
                  </p>
                  <p className="text-[#526058]">
                    2. Paper Standard: Re-canvased from US Letter to ISO A4 (210 × 297 mm) preserving native vector sharpness.
                  </p>
                </div>

                {/* Schematic Diagram Box */}
                <div className="rounded border border-[#15803d]/35 bg-[#f4fbf6] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-semibold text-[#14532d]">
                      Figure 2.1: Truss Span Cross-Section
                    </span>
                    <span className="font-measure text-[8.5px] text-[#15803d] whitespace-nowrap shrink-0">
                      110 × 52 mm
                    </span>
                  </div>
                  <svg viewBox="0 0 220 52" className="w-full h-10 text-[#15803d]" fill="none">
                    <path
                      d="M8 44 L44 10 L82 44 L120 10 L158 44 L196 10 L212 44 Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <line x1="8" y1="44" x2="212" y2="44" stroke="currentColor" strokeWidth="1.6" />
                    <line x1="44" y1="10" x2="196" y2="10" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
                  </svg>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="h-1.5 w-[92%] rounded-full bg-[#e4e9e1]" />
                  <div className="h-1.5 w-[78%] rounded-full bg-[#e4e9e1]" />
                  <div className="h-1.5 w-[86%] rounded-full bg-[#e4e9e1]" />
                </div>
              </div>

              {/* Safely Raised Page Number */}
              <div className="flex items-center justify-between pt-2 border-t border-[#eceee6]">
                <span className="font-measure text-[8.5px] text-[#15803d]">
                  Footer 18 mm · Clear
                </span>
                <span className="font-measure text-[9px] font-semibold text-[#0f1f18]">
                  Page 14 of 42
                </span>
              </div>
            </div>
          </div>

          {/* LAYER B (Clipped Top): RAW UNCHECKED FILE WITH REAL PRINT MISTAKES (Left side visible) */}
          <div
            style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            className="absolute inset-0 bg-[#fffdfb]"
          >
            {/* Orange Danger Binding Gutter Overlapping Text */}
            <div className="absolute inset-y-0 left-0 w-[11%] bg-[#ea580c]/18 border-r-2 border-[#ea580c] flex flex-col justify-evenly items-center py-4 z-10">
              {Array.from({ length: 13 }).map((_, i) => (
                <span
                  key={i}
                  className="size-2 rounded-full bg-[#0f1f18]/80 ring-1 ring-white"
                />
              ))}
            </div>

            {/* Bottom 12.7 mm Inkjet Roller Clip Zone */}
            <div className="absolute inset-x-0 bottom-0 h-[7.2%] bg-[#ea580c]/22 border-t border-dashed border-[#ea580c] z-10 flex items-center justify-start pl-[13%]">
              <span className="font-measure text-[8.5px] font-semibold text-[#9a3412] bg-white/90 px-1.5 py-0.5 rounded">
                12.7 mm Roller Cutoff
              </span>
            </div>

            {/* Raw Colliding Content (Too far left -> Punched! Footer too low -> Clipped!) */}
            <div className="absolute top-[8%] bottom-[2%] left-[5%] right-[5%] flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#f0dfd4] pb-2">
                  <span className="text-[11px] sm:text-xs font-bold tracking-tight text-[#0f1f18]">
                    Structural Load Analysis Report
                  </span>
                  <span className="font-measure text-[9px] text-[#c2410c] bg-[#ffedd5] px-1.5 py-0.5 rounded whitespace-nowrap shrink-0">
                    Clipped · 5 mm
                  </span>
                </div>

                <div className="space-y-1.5 text-[9px] sm:text-[10px] leading-[1.55] text-[#28362e]">
                  <p>
                    1. Executive Findings: Left margin sits only 5 mm from paper edge. Spiral coil punches directly through the first two letters of every line.
                  </p>
                  <p className="text-[#526058]">
                    2. Paper Standard: Saved in US Letter (215.9 × 279.4 mm) for an ISO A4 shop tray, causing unpredictable edge truncation.
                  </p>
                </div>

                <div className="rounded border border-[#ea580c]/45 bg-[#fff7ed] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-semibold text-[#9a3412]">
                      Figure 2.1: Truss Span Cross-Section
                    </span>
                    <span className="font-measure text-[8.5px] text-[#c2410c]">
                      Size Unverified
                    </span>
                  </div>
                  <svg viewBox="0 0 220 52" className="w-full h-10 text-[#c2410c]" fill="none">
                    <path
                      d="M8 44 L44 10 L82 44 L120 10 L158 44 L196 10 L212 44 Z"
                      stroke="currentColor"
                      strokeWidth="1.4"
                    />
                    <line x1="8" y1="44" x2="212" y2="44" stroke="currentColor" strokeWidth="1.6" />
                    <line x1="44" y1="10" x2="196" y2="10" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 3" />
                  </svg>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="h-1.5 w-[96%] rounded-full bg-[#e8dfd8]" />
                  <div className="h-1.5 w-[84%] rounded-full bg-[#e8dfd8]" />
                  <div className="h-1.5 w-[90%] rounded-full bg-[#e8dfd8]" />
                </div>
              </div>

              {/* Clipped Page Number Sitting Inside the Bottom Roller Band */}
              <div className="flex items-center justify-end pr-2 pb-0.5">
                <span className="font-measure text-[9px] font-semibold text-[#9a3412] line-through decoration-[#ea580c]">
                  Page 14 of 42
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Vertical Comparison Divider + Tactile Orange/Green Handle */}
          <div
            style={{ left: `${splitPct}%` }}
            className="absolute inset-y-0 w-[2px] -ml-[1px] bg-[#16a34a] z-20 pointer-events-none"
          >
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-8 rounded-full bg-[#ea580c] text-white shadow-md flex items-center justify-center border-2 border-white">
              <GripVertical className="size-3.5" />
            </div>
            {/* Top Status Labels Attached to Divider */}
            <div className="absolute top-2.5 right-2.5 rounded-md bg-[#ea580c] text-white px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shadow-xs">
              Before
            </div>
            <div className="absolute top-2.5 left-2.5 rounded-md bg-[#15803d] text-white px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shadow-xs">
              Auto-Fixed
            </div>
          </div>

          {/* Drag-Drop File Hover Veil (Bright Frosted Mint-Glass) */}
          {(isFileHover || isAnalyzing) && (
            <div className="absolute inset-0 z-30 bg-[#ecfdf3]/92 backdrop-blur-xs flex flex-col items-center justify-center text-[#1d352a] p-6 text-center gap-2.5">
              <Upload className="size-7 text-[#16a34a]" />
              <div className="font-display text-lg font-bold">
                {isAnalyzing ? "Inspecting document margins..." : "Release to open in Studio"}
              </div>
              <p className="text-xs text-[#52685d] max-w-[240px]">
                PDF, Word (.docx), or Photo processed strictly in browser memory.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Metric Strip */}
      <div className="mt-4 flex items-center justify-between text-[11px] text-[#4e5d55] px-1">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[#ea580c]" />
          Spiral punch & roller clip risk
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[#15803d]" />
          Shifted clear & print-ready
        </span>
      </div>
    </div>
  );
}
