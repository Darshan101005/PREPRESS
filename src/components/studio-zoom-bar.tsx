"use client";

import React from "react";
import { Maximize2, Minimize2, Minus, Plus, RotateCcw } from "lucide-react";

interface StudioZoomBarProps {
  percent: number;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onReset: () => void;
  hint?: string;
  extraAction?: React.ReactNode;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

export function StudioZoomBar({
  percent,
  onZoomOut,
  onZoomIn,
  onReset,
  hint = "Scroll to zoom",
  extraAction,
  isFullscreen = false,
  onToggleFullscreen,
}: StudioZoomBarProps) {
  return (
    <div
      data-no-pan="true"
      className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-t border-[#e4eee0] bg-[#fafcf8]"
    >
      <span className="text-[11px] text-[#52685d] font-medium hidden sm:inline">
        {hint}
      </span>

      <div className="flex items-center gap-1.5 ml-auto">
        {extraAction}
        <div className="inline-flex items-center rounded-full bg-white border border-[#d6e4d3] p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Zoom out"
            className="size-7 rounded-full hover:bg-[#fff5eb] hover:text-[#ea580c] flex items-center justify-center text-[#3d5448] transition-colors cursor-pointer"
          >
            <Minus className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={onReset}
            title="Reset zoom to 100%"
            className="px-2.5 h-7 font-measure text-xs font-bold text-[#1d352a] hover:text-[#ea580c] transition-colors cursor-pointer min-w-[52px] text-center"
          >
            {percent}%
          </button>
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Zoom in"
            className="size-7 rounded-full hover:bg-[#fff5eb] hover:text-[#ea580c] flex items-center justify-center text-[#3d5448] transition-colors cursor-pointer"
          >
            <Plus className="size-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={onReset}
          aria-label="Fit to canvas"
          title="Reset zoom"
          className="h-8 px-2.5 rounded-full bg-white border border-[#d6e4d3] hover:border-[#ea580c] hover:text-[#ea580c] text-[11px] font-bold text-[#52685d] inline-flex items-center gap-1 transition-colors cursor-pointer"
        >
          <RotateCcw className="size-3" />
          <span>Fit</span>
        </button>

        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? "Minimize canvas" : "Expand canvas to full screen"}
            title={isFullscreen ? "Minimize (Esc)" : "Full screen canvas"}
            className={`h-8 px-2.5 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
              isFullscreen
                ? "bg-[#ea580c] border-[#ea580c] text-white hover:bg-[#f97316]"
                : "bg-white border-[#d6e4d3] hover:border-[#ea580c] hover:text-[#ea580c] text-[#52685d]"
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="size-3" />
                <span>Minimize</span>
              </>
            ) : (
              <>
                <Maximize2 className="size-3" />
                <span>Full screen</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
