"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface AdminSelectOption {
  value: string;
  label: string;
}

export function AdminSelect({
  value,
  options,
  onChange,
  variant = "pill",
  placeholder = "Select...",
  className = "",
  ariaLabel,
}: {
  value: string;
  options: AdminSelectOption[];
  onChange: (value: string) => void;
  variant?: "pill" | "field";
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);

  const triggerBase =
    variant === "pill"
      ? "h-9 rounded-full bg-white border border-[#cde0ca] hover:border-[#ea580c] px-3.5 text-xs font-semibold text-[#1d352a]"
      : "w-full h-9 rounded-xl bg-[#f7faf5] border border-[#cde0ca] hover:border-[#ea580c] px-3 text-xs font-semibold text-[#1d352a]";

  return (
    <div ref={rootRef} className={`relative ${variant === "field" ? "w-full" : "inline-block"} ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center justify-between gap-2 transition-colors cursor-pointer outline-none focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/15 ${triggerBase} ${
          open ? "border-[#ea580c] ring-2 ring-[#ea580c]/15" : ""
        }`}
      >
        <span className="truncate">{selected?.label || placeholder}</span>
        <ChevronDown
          className={`size-3.5 text-[#52685d] shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#ea580c]" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 mt-1.5 min-w-full w-max max-w-[260px] z-50 rounded-2xl bg-white border border-[#dce7d8] shadow-[0_14px_34px_-10px_rgba(15,23,42,0.16)] p-1.5 space-y-0.5">
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#fff5eb] text-[#9a3412]"
                    : "text-[#1d352a] hover:bg-[#f7faf5]"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && <Check className="size-3.5 text-[#ea580c] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
