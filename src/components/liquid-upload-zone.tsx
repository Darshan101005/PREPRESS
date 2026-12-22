"use client";

import React, { useEffect, useId, useState } from "react";
import { FileText, Image as ImageIcon, Lock, Upload } from "lucide-react";
import { PrintMode } from "@/lib/print-standards";

interface LiquidUploadZoneProps {
  mode: PrintMode;
  onModeChange: (mode: PrintMode) => void;
  onChooseClick?: () => void;
  onDropFile: (file: File) => void;
  onSampleReport: () => void;
  onSamplePhoto: () => void;
  isAnalyzing: boolean;
  errorMsg?: string | null;
  compact?: boolean;
  accept?: string;
}

export function LiquidUploadZone({
  mode,
  onModeChange,
  onDropFile,
  onSampleReport,
  onSamplePhoto,
  isAnalyzing,
  errorMsg,
  compact = false,
  accept,
}: LiquidUploadZoneProps) {
  const inputId = useId();
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const resolvedAccept =
    accept ??
    (mode === "photo"
      ? ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
      : ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document");

  useEffect(() => {
    if (!isAnalyzing) {
      setUploadProgress(0);
      return;
    }

    setUploadProgress(14);
    const t1 = setTimeout(() => setUploadProgress(46), 140);
    const t2 = setTimeout(() => setUploadProgress(78), 380);
    const t3 = setTimeout(() => setUploadProgress(96), 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [isAnalyzing]);

  const statusText = isAnalyzing
    ? `Uploading ${uploadProgress}%`
    : isDragging
      ? "Release to launch Studio"
      : mode === "photo"
        ? "Drop or choose photo"
        : "Drop or choose file";

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        const dropped = e.dataTransfer.files?.[0];
        if (dropped) onDropFile(dropped);
      }}
      className={`relative overflow-hidden rounded-2xl bg-white border-2 transition-all duration-200 shadow-[0_18px_42px_-20px_rgba(29,53,42,0.14)] ${
        isDragging || isAnalyzing
          ? "border-[#ea580c] bg-[#fffaf5]"
          : "border-dashed border-[#c7dcc3] hover:border-[#16a34a]"
      } ${compact ? "p-5 sm:p-6" : "p-6 sm:p-8"}`}
    >
      <div className="relative z-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex flex-wrap rounded-2xl sm:rounded-full bg-[#f1f5f9] border border-[#e2e8f0] p-1 gap-1 max-w-full">
            <button
              type="button"
              onClick={() => onModeChange("document")}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                mode === "document"
                  ? "bg-white text-[#1d352a] shadow-xs"
                  : "text-[#52685d] hover:text-[#1d352a]"
              }`}
            >
              <FileText className="size-3.5 text-[#16a34a] shrink-0" />
              <span>PDF &amp; Word (.docx)</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange("photo")}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                mode === "photo"
                  ? "bg-white text-[#1d352a] shadow-xs"
                  : "text-[#52685d] hover:text-[#1d352a]"
              }`}
            >
              <ImageIcon className="size-3.5 text-[#ea580c] shrink-0" />
              <span>Photo Lab (JPG / PNG)</span>
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803d]">
            <Lock className="size-3.5 shrink-0" />
            <span>100% browser-local</span>
          </span>
        </div>

        <div className="flex flex-col items-center text-center gap-3.5 py-2">
          <label
            htmlFor={inputId}
            aria-disabled={isAnalyzing}
            className={`relative overflow-hidden inline-flex items-center justify-center h-13 w-full sm:w-auto sm:min-w-[244px] max-w-full px-6 sm:px-8 rounded-full font-bold text-sm transition-all duration-200 active:scale-[0.98] focus-within:ring-2 focus-within:ring-[#ea580c]/40 focus-within:ring-offset-2 ${
              isAnalyzing
                ? "bg-[#ffedd5] border border-[#fdba74] shadow-inner cursor-wait pointer-events-none"
                : "bg-[#ea580c] hover:bg-[#f97316] text-white shadow-md cursor-pointer"
            }`}
          >
            <input
              id={inputId}
              type="file"
              accept={resolvedAccept}
              disabled={isAnalyzing}
              className="sr-only"
              onClick={(e) => {
                e.currentTarget.value = "";
              }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onDropFile(file);
              }}
            />
            {isAnalyzing && (
              <>
                <span
                  aria-hidden="true"
                  style={{
                    width: `${uploadProgress}%`,
                    transition: "width 340ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                  className="pointer-events-none absolute inset-y-0 left-0 z-0 bg-gradient-to-r from-[#ea580c] via-[#f97316] to-[#fb923c]"
                >
                  <span className="absolute inset-0 overflow-hidden">
                    <span className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-liquid-sheen" />
                  </span>

                  <span className="absolute inset-y-0 -right-2.5 w-3.5 overflow-hidden">
                    <svg
                      viewBox="0 0 24 200"
                      preserveAspectRatio="none"
                      className="w-full h-[200%] animate-liquid-meniscus"
                    >
                      <path
                        d="M0,0 L12,0 C20,25 4,50 12,75 C20,100 4,125 12,150 C20,175 4,200 12,200 L0,200 Z"
                        fill="#fb923c"
                      />
                    </svg>
                  </span>
                </span>

                <span className="relative z-10 inline-flex items-center gap-2 text-[#9a3412] font-measure">
                  <Upload className="size-4" />
                  <span>{statusText}</span>
                </span>

                <span
                  aria-hidden="true"
                  style={{
                    clipPath: `inset(0 ${Math.max(0, 100 - uploadProgress)}% 0 0)`,
                    transition: "clip-path 340ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                  className="pointer-events-none absolute inset-0 z-20 inline-flex items-center justify-center gap-2 text-white font-measure"
                >
                  <Upload className="size-4" />
                  <span>{statusText}</span>
                </span>
              </>
            )}

            {!isAnalyzing && (
              <span className="relative z-10 inline-flex items-center gap-2">
                <Upload className="size-4" />
                <span>{statusText}</span>
              </span>
            )}
          </label>

          <div className="space-y-0.5 text-xs text-[#52685d] leading-relaxed max-w-sm">
            <div className="font-semibold text-[#1d352a]">
              {mode === "photo"
                ? "Supports JPG, PNG, and WebP photos"
                : "Supports PDF and Word (.docx) documents"}
            </div>
            <div>Click or drag & drop anywhere on the page. Zero server uploads.</div>
          </div>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs text-[#991b1b] text-center">
            {errorMsg}
          </div>
        )}

        <div className="pt-3.5 border-t border-[#e5ede2] flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-[#52685d]">
          <span>No file ready? Try a live sample:</span>
          <button
            type="button"
            onClick={onSampleReport}
            className="font-semibold text-[#16a34a] hover:text-[#15803d] underline underline-offset-4 cursor-pointer"
          >
            Try 6-page report (PDF)
          </button>
          <button
            type="button"
            onClick={onSamplePhoto}
            className="font-semibold text-[#9a3412] hover:text-[#ea580c] underline underline-offset-4 cursor-pointer"
          >
            Try 16:9 photo sample
          </button>
        </div>
      </div>
    </div>
  );
}
