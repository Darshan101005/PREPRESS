"use client";

import React, { useEffect, useRef, useState } from "react";
import { Lock, Upload } from "lucide-react";

interface GlobalDropCatcherProps {
  onDropFile: (file: File) => void;
  title?: string;
  subtitle?: string;
  disabled?: boolean;
}

function hasFilePayload(dt: DataTransfer | null): boolean {
  if (!dt) return false;
  if (dt.types && Array.from(dt.types).includes("Files")) return true;
  if (dt.items && Array.from(dt.items).some((item) => item.kind === "file")) return true;
  return false;
}

export function GlobalDropCatcher({
  onDropFile,
  title = "Drop your file anywhere",
  subtitle = "Supports PDF, Word (.docx), and Photos (JPG, PNG, WebP)",
  disabled = false,
}: GlobalDropCatcherProps) {
  const [isActive, setIsActive] = useState(false);
  const depthRef = useRef(0);
  const onDropRef = useRef(onDropFile);

  useEffect(() => {
    onDropRef.current = onDropFile;
  }, [onDropFile]);

  useEffect(() => {
    if (disabled) {
      depthRef.current = 0;
      setIsActive(false);
      return;
    }

    const handleDragEnter = (e: DragEvent) => {
      if (!hasFilePayload(e.dataTransfer)) return;
      e.preventDefault();
      depthRef.current += 1;
      setIsActive(true);
    };

    const handleDragOver = (e: DragEvent) => {
      if (!hasFilePayload(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "copy";
      }
      if (!isActive) setIsActive(true);
    };

    const handleDragLeave = (e: DragEvent) => {
      if (!hasFilePayload(e.dataTransfer)) return;
      depthRef.current = Math.max(0, depthRef.current - 1);
      if (depthRef.current === 0) {
        setIsActive(false);
      }
    };

    const handleDrop = (e: DragEvent) => {
      if (!hasFilePayload(e.dataTransfer)) return;
      e.preventDefault();
      depthRef.current = 0;
      setIsActive(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) {
        onDropRef.current(file);
      }
    };

    const handleDragEnd = () => {
      depthRef.current = 0;
      setIsActive(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        depthRef.current = 0;
        setIsActive(false);
      }
    };

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);
    window.addEventListener("dragend", handleDragEnd);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("drop", handleDrop);
      window.removeEventListener("dragend", handleDragEnd);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [disabled, isActive]);

  if (!isActive) return null;

  return (
    <div
      role="dialog"
      aria-label="Drop file to upload"
      onDragOver={(e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        depthRef.current = 0;
        setIsActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) onDropRef.current(file);
      }}
      className="fixed inset-0 z-50 bg-[#1d352a]/20 backdrop-blur-[4px] p-4 sm:p-10 flex items-center justify-center animate-in fade-in duration-150"
    >
      <div className="w-full max-w-2xl min-h-[340px] rounded-3xl bg-white/98 border-[3px] border-dashed border-[#ea580c] shadow-[0_32px_90px_-16px_rgba(29,53,42,0.28)] p-8 sm:p-12 flex flex-col items-center justify-center text-center gap-4 pointer-events-none">
        <div className="size-20 rounded-full bg-[#fff7ed] border-2 border-[#fdba74] flex items-center justify-center shadow-sm">
          <Upload className="size-9 text-[#ea580c] animate-bounce" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1d352a]">
            {title}
          </h2>
          <p className="text-sm text-[#52685d] max-w-md mx-auto">
            {subtitle}
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#f0fdf4] border border-[#bbf7d0] px-3.5 py-1.5 text-xs font-semibold text-[#15803d]">
          <Lock className="size-3.5" />
          <span>100% browser-local · never leaves your device</span>
        </div>
      </div>
    </div>
  );
}
