"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, Calendar, Clock, Loader2, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminDatePicker, getLocalTodayIso } from "@/components/admin/admin-date-picker";

export type DeleteActivityScope = "15m" | "30m" | "1d" | "date" | "all";

interface DeleteActivityModalProps {
  open: boolean;
  onClose: () => void;
  onDeleted: (deletedCount: number, summaryLabel: string) => void;
  onError: (message: string) => void;
}

const SCOPE_OPTIONS: {
  id: DeleteActivityScope;
  title: string;
  desc: string;
  danger?: boolean;
}[] = [
  {
    id: "15m",
    title: "Last 15 minutes",
    desc: "Remove recent activity logged within the past 15 minutes.",
  },
  {
    id: "30m",
    title: "Last 30 minutes",
    desc: "Remove activity logged within the past 30 minutes.",
  },
  {
    id: "1d",
    title: "Last 24 hours (1 day)",
    desc: "Remove all activity logged during the last 24 hours.",
  },
  {
    id: "date",
    title: "Specific date",
    desc: "Clear all activity recorded on one chosen calendar date.",
  },
  {
    id: "all",
    title: "Entire activity log",
    desc: "Permanently wipe every record from the live activity history.",
    danger: true,
  },
];

export function DeleteActivityModal({
  open,
  onClose,
  onDeleted,
  onError,
}: DeleteActivityModalProps) {
  const [scope, setScope] = useState<DeleteActivityScope>("15m");
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalTodayIso());
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [loadingCount, setLoadingCount] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) onCloseRef.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, deleting]);

  useEffect(() => {
    if (!open) return;
    if (scope === "date" && !selectedDate) {
      setPreviewCount(0);
      return;
    }

    let cancelled = false;
    setLoadingCount(true);
    setLocalError(null);

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

    fetch("/api/admin/activity", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scope,
        date: scope === "date" ? selectedDate : undefined,
        tz,
        preview: true,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (typeof data.count === "number") {
          setPreviewCount(data.count);
        } else {
          setPreviewCount(0);
        }
      })
      .catch(() => {
        if (!cancelled) setPreviewCount(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingCount(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, scope, selectedDate]);

  if (!open) return null;

  const summaryLabel =
    scope === "15m"
      ? "last 15 minutes"
      : scope === "30m"
        ? "last 30 minutes"
        : scope === "1d"
          ? "last 24 hours"
          : scope === "date"
            ? selectedDate
            : "entire activity log";

  const handleConfirmDelete = async () => {
    if (scope === "date" && !selectedDate) {
      setLocalError("Please choose a date first.");
      return;
    }
    setDeleting(true);
    setLocalError(null);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const res = await fetch("/api/admin/activity", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope,
          date: scope === "date" ? selectedDate : undefined,
          tz,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || "Could not clear activity records.";
        setLocalError(msg);
        onError(msg);
        return;
      }
      onDeleted(Number(data.deletedCount ?? 0), summaryLabel);
      onClose();
    } catch {
      const msg = "Could not reach server to delete activity logs.";
      setLocalError(msg);
      onError(msg);
    } finally {
      setDeleting(false);
    }
  };

  const canDelete = !deleting && !loadingCount && (previewCount === null || previewCount > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f1f18]/45 backdrop-blur-[2px]"
      onClick={() => {
        if (!deleting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-activity-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-3xl bg-white border border-[#dce7d8] shadow-2xl overflow-hidden text-[#1d352a]"
      >
        <div className="px-6 py-5 border-b border-[#edf3eb] bg-[#fafcf8] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="size-10 rounded-2xl bg-[#fef2f2] border border-[#fecaca] text-[#dc2626] flex items-center justify-center shrink-0">
              <Trash2 className="size-5" />
            </span>
            <div>
              <h2 id="delete-activity-title" className="font-display text-lg font-extrabold text-[#1d352a]">
                Clear Activity Logs
              </h2>
              <p className="text-xs text-[#52685d] mt-0.5">
                Choose the time range to remove from the live activity monitor.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            aria-label="Close modal"
            className="size-8 rounded-xl border border-[#dce7d8] bg-white hover:border-[#ea580c] text-[#52685d] hover:text-[#1d352a] flex items-center justify-center cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="space-y-2">
            {SCOPE_OPTIONS.map((opt) => {
              const selected = scope === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`w-full text-left rounded-2xl border px-4 py-3 transition-all flex items-start gap-3 cursor-pointer ${
                    selected
                      ? opt.danger
                        ? "bg-[#fef2f2] border-[#dc2626] ring-2 ring-[#dc2626]/15"
                        : "bg-[#fff5eb] border-[#ea580c] ring-2 ring-[#ea580c]/15"
                      : "bg-white border-[#dce7d8] hover:border-[#cde0ca] hover:bg-[#fafcf8]"
                  }`}
                >
                  <span
                    className={`mt-0.5 size-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selected
                        ? opt.danger
                          ? "border-[#dc2626]"
                          : "border-[#ea580c]"
                        : "border-[#cbd5e1]"
                    }`}
                  >
                    {selected && (
                      <span
                        className={`size-2 rounded-full ${opt.danger ? "bg-[#dc2626]" : "bg-[#ea580c]"}`}
                      />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {opt.id === "date" ? (
                        <Calendar className="size-3.5 text-[#ea580c]" />
                      ) : opt.id === "all" ? (
                        <AlertTriangle className="size-3.5 text-[#dc2626]" />
                      ) : (
                        <Clock className="size-3.5 text-[#15803d]" />
                      )}
                      <span
                        className={`text-xs font-extrabold ${
                          opt.danger ? "text-[#b91c1c]" : "text-[#1d352a]"
                        }`}
                      >
                        {opt.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#52685d] mt-0.5">{opt.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {scope === "date" && (
            <div className="rounded-2xl bg-[#f7faf5] border border-[#dce7d8] p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#1d352a]">Select calendar date</div>
                <div className="text-[11px] text-[#52685d]">
                  Matches your local timezone ({Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"}).
                </div>
              </div>
              <AdminDatePicker
                value={selectedDate}
                onChange={setSelectedDate}
                allowClear={false}
                align="right"
                active
              />
            </div>
          )}

          <div
            className={`rounded-2xl border px-4 py-3 text-xs flex items-center gap-2.5 ${
              scope === "all"
                ? "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
                : previewCount === 0
                  ? "bg-[#f7faf5] border-[#dce7d8] text-[#52685d]"
                  : "bg-[#fff5eb] border-[#fdba74] text-[#9a3412]"
            }`}
          >
            {loadingCount ? (
              <>
                <Loader2 className="size-4 animate-spin shrink-0" />
                <span className="font-semibold">Checking matching activity records...</span>
              </>
            ) : previewCount === 0 ? (
              <span className="font-semibold">
                No activity records match the selected range ({summaryLabel}).
              </span>
            ) : (
              <>
                <AlertTriangle className="size-4 shrink-0" />
                <span className="font-semibold">
                  <strong className="font-measure">{previewCount ?? 0}</strong> activity{" "}
                  {previewCount === 1 ? "record" : "records"} from <strong>{summaryLabel}</strong> will
                  be permanently deleted. This cannot be undone.
                </span>
              </>
            )}
          </div>

          {localError && (
            <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs font-semibold text-[#991b1b]">
              {localError}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#edf3eb] bg-[#fafcf8] flex items-center justify-end gap-2.5">
          <Button
            type="button"
            variant="outline"
            disabled={deleting}
            onClick={onClose}
            className="h-10 rounded-xl bg-white border-[#cde0ca] font-bold px-4"
          >
            Cancel
          </Button>
          <Button
            type="button"
            disabled={!canDelete}
            onClick={() => void handleConfirmDelete()}
            className={`h-10 rounded-xl font-bold px-5 text-white gap-1.5 ${
              scope === "all"
                ? "bg-[#dc2626] hover:bg-[#b91c1c]"
                : "bg-[#ea580c] hover:bg-[#c2410c]"
            }`}
          >
            {deleting ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
            <span>
              {deleting
                ? "Deleting..."
                : previewCount !== null && previewCount > 0
                  ? `Delete ${previewCount} ${previewCount === 1 ? "Record" : "Records"}`
                  : "Clear Activity"}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
