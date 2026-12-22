"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";

interface AdminDatePickerProps {
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  active?: boolean;
  align?: "left" | "right";
  allowClear?: boolean;
  className?: string;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function getLocalTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function parseIsoParts(iso: string): { year: number; month: number; day: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]) - 1, day: Number(m[3]) };
}

function formatDisplayDate(iso: string): string {
  const p = parseIsoParts(iso);
  if (!p) return iso;
  const d = new Date(p.year, p.month, p.day);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function AdminDatePicker({
  value,
  onChange,
  placeholder = "Select date",
  active = false,
  align = "left",
  allowClear = true,
  className = "",
}: AdminDatePickerProps) {
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const [open, setOpen] = useState(false);
  const initial = parseIsoParts(value) || parseIsoParts(todayIso)!;
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const p = parseIsoParts(value);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: { iso: string; day: number; inMonth: boolean }[] = [];

    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = daysInPrevMonth - i;
      const dt = new Date(viewYear, viewMonth - 1, d);
      cells.push({
        iso: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`,
        day: d,
        inMonth: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        iso: `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`,
        day: d,
        inMonth: true,
      });
    }

    while (cells.length < 42) {
      const nextDay = cells.length - (startWeekday + daysInMonth) + 1;
      const dt = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({
        iso: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`,
        day: nextDay,
        inMonth: false,
      });
    }

    return cells;
  }, [viewYear, viewMonth]);

  const stepMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const selectDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const isHighlighted = active || Boolean(value);

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`h-9 inline-flex items-center gap-2 rounded-full border px-3.5 text-xs font-bold transition-colors cursor-pointer ${
          isHighlighted
            ? "bg-[#fff5eb] border-[#ea580c] text-[#9a3412] ring-2 ring-[#ea580c]/15"
            : "bg-white border-[#cde0ca] text-[#3d5448] hover:border-[#ea580c]"
        }`}
      >
        <CalendarIcon className={`size-3.5 shrink-0 ${isHighlighted ? "text-[#ea580c]" : "text-[#52685d]"}`} />
        <span className="whitespace-nowrap">
          {value ? formatDisplayDate(value) : placeholder}
        </span>
        {value && allowClear && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear selected date"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onChange("");
              }
            }}
            className="ml-0.5 size-4 rounded-full hover:bg-[#fed7aa] inline-flex items-center justify-center text-[#9a3412]"
          >
            <X className="size-3" />
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose date"
          className={`absolute top-full mt-2 z-50 w-[276px] rounded-2xl bg-white border border-[#cde0ca] shadow-xl p-3.5 text-[#1d352a] ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
              className="size-7 rounded-lg border border-[#dce7d8] bg-[#f7faf5] hover:border-[#ea580c] hover:text-[#ea580c] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="font-display text-xs font-extrabold tracking-tight text-[#1d352a]">
              {MONTHS[viewMonth]} {viewYear}
            </div>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Next month"
              className="size-7 rounded-lg border border-[#dce7d8] bg-[#f7faf5] hover:border-[#ea580c] hover:text-[#ea580c] flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {WEEKDAYS.map((w) => (
              <div
                key={w}
                className="text-center text-[10px] font-bold uppercase tracking-wider text-[#64748b] py-1"
              >
                {w}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell) => {
              const isSelected = value === cell.iso;
              const isToday = todayIso === cell.iso;
              const isFuture = cell.iso > todayIso;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isFuture}
                  onClick={() => selectDate(cell.iso)}
                  className={`h-8 rounded-lg text-[11px] font-measure font-bold transition-colors flex items-center justify-center ${
                    isFuture
                      ? "text-[#cbd5e1] cursor-not-allowed"
                      : isSelected
                        ? "bg-[#ea580c] text-white shadow-xs cursor-pointer"
                        : isToday
                          ? "bg-[#ecfdf3] text-[#15803d] border border-[#16a34a]/50 hover:bg-[#dcfce7] cursor-pointer"
                          : cell.inMonth
                            ? "text-[#1d352a] hover:bg-[#f7faf5] hover:text-[#ea580c] cursor-pointer"
                            : "text-[#94a3b8] hover:bg-[#f7faf5] cursor-pointer"
                  }`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className="mt-3 pt-2.5 border-t border-[#edf3eb] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => selectDate(todayIso)}
              className="px-2.5 py-1 rounded-lg bg-[#ecfdf3] hover:bg-[#dcfce7] text-[#15803d] text-[11px] font-bold transition-colors cursor-pointer"
            >
              Today
            </button>
            {allowClear ? (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="px-2.5 py-1 rounded-lg text-[#52685d] hover:bg-[#f7faf5] hover:text-[#1d352a] text-[11px] font-bold transition-colors cursor-pointer"
              >
                Clear
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-2.5 py-1 rounded-lg text-[#52685d] hover:bg-[#f7faf5] hover:text-[#1d352a] text-[11px] font-bold transition-colors cursor-pointer"
              >
                Done
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
