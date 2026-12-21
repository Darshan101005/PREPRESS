"use client";

import React from "react";
import { Calculator, Plus, Trash2 } from "lucide-react";
import {
  BulkSlab,
  computeCustomPrintCost,
  CurrencyCode,
  getBindingSpec,
  PrintCostConfig,
  PrintSettings,
} from "@/lib/print-standards";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

interface PrintCostCalculatorProps {
  totalPages: number;
  blankPages: number[];
  deletedPages?: number[];
  settings: PrintSettings;
  onUpdateSettings: (patch: Partial<PrintSettings>) => void;
}

const CURRENCY_LABELS: Record<CurrencyCode, string> = {
  INR: "₹ INR (Rupees)",
  USD: "$ USD (Dollars)",
  EUR: "€ EUR (Euros)",
  GBP: "£ GBP (Pounds)",
};

export function PrintCostCalculator({
  totalPages,
  blankPages,
  deletedPages = [],
  settings,
  onUpdateSettings,
}: PrintCostCalculatorProps) {
  const cfg = settings.costConfig;
  const binding = getBindingSpec(settings.bindingId);
  const isDuplex = settings.duplexMode !== "single";
  const result = computeCustomPrintCost(totalPages, blankPages, settings, deletedPages);

  const patchCost = (patch: Partial<PrintCostConfig>) => {
    onUpdateSettings({
      costConfig: { ...cfg, ...patch },
      ...(patch.currency ? { currency: patch.currency } : {}),
    });
  };

  const updateSlab = (id: string, patch: Partial<BulkSlab>) => {
    patchCost({
      slabs: cfg.slabs.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const addSlab = () => {
    const last = cfg.slabs[cfg.slabs.length - 1];
    const nextMin = last ? (last.maxPages ?? last.minPages + 19) + 1 : 1;
    patchCost({
      slabs: [
        ...cfg.slabs.map((s, idx) =>
          idx === cfg.slabs.length - 1 && s.maxPages === null
            ? { ...s, maxPages: nextMin - 1 }
            : s
        ),
        {
          id: `slab-${Date.now()}`,
          minPages: nextMin,
          maxPages: null,
          bwRate: Math.max(0.5, Number(((last?.bwRate ?? 2) * 0.8).toFixed(2))),
          colorRate: Math.max(1, Number(((last?.colorRate ?? 8) * 0.8).toFixed(2))),
        },
      ],
    });
  };

  const removeSlab = (id: string) => {
    if (cfg.slabs.length <= 1) return;
    patchCost({ slabs: cfg.slabs.filter((s) => s.id !== id) });
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="grid grid-cols-2 gap-2.5">
        <label className="space-y-1">
          <span className="font-semibold text-[#3d5448] block">Page range</span>
          <input
            type="text"
            placeholder={`All (1–${totalPages})`}
            value={settings.pageRange}
            onChange={(e) => onUpdateSettings({ pageRange: e.target.value })}
            className="w-full h-9 rounded-xl border border-[#d6e4d3] bg-white px-3 text-xs text-[#1d352a] focus:outline-none focus:border-[#ea580c]"
          />
        </label>
        <label className="space-y-1">
          <span className="font-semibold text-[#3d5448] block">Copies</span>
          <input
            type="number"
            min={1}
            max={500}
            value={settings.copies}
            onChange={(e) =>
              onUpdateSettings({ copies: Math.max(1, Number(e.target.value) || 1) })
            }
            className="w-full h-9 rounded-xl border border-[#d6e4d3] bg-white px-3 text-xs font-measure font-semibold text-[#1d352a] focus:outline-none focus:border-[#ea580c]"
          />
        </label>
      </div>

      <div className="space-y-1">
        <span className="font-semibold text-[#3d5448] block">Currency</span>
        <Select
          value={cfg.currency}
          onValueChange={(v) => {
            if (v) patchCost({ currency: v as CurrencyCode });
          }}
        >
          <SelectTrigger className="w-full h-9 rounded-xl bg-white border-[#d6e4d3]">
            <SelectValue>{CURRENCY_LABELS[cfg.currency]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {(Object.keys(CURRENCY_LABELS) as CurrencyCode[]).map((code) => (
              <SelectItem key={code} value={code}>
                {CURRENCY_LABELS[code]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <span className="font-semibold text-[#3d5448] block">Color pages</span>
        <div className="grid grid-cols-3 gap-1 bg-[#f1f5f9] p-1 rounded-xl">
          {(
            [
              { id: "all-bw", label: "All B&W" },
              { id: "all-color", label: "All Color" },
              { id: "mixed", label: "Mixed" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => patchCost({ colorMixMode: opt.id })}
              className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                cfg.colorMixMode === opt.id
                  ? "bg-white text-[#1d352a] shadow-xs"
                  : "text-[#52685d]"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {cfg.colorMixMode === "mixed" && (
          <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-2.5 flex items-center justify-between gap-2">
            <span className="text-[11px] text-[#3d5448]">
              Color pages (out of {result.effectivePages}):
            </span>
            <input
              type="number"
              min={0}
              max={result.effectivePages}
              value={cfg.mixedColorPages}
              onChange={(e) =>
                patchCost({
                  mixedColorPages: Math.max(
                    0,
                    Math.min(result.effectivePages, Number(e.target.value) || 0)
                  ),
                })
              }
              className="w-16 h-7 rounded-lg border border-[#d6e4d3] bg-white px-2 text-center font-measure font-bold"
            />
          </div>
        )}
      </div>

      <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-bold text-[#1d352a]">
            {isDuplex ? "Front & back sheet rates" : "Single-side page rates"}
          </span>
          <span className="font-measure text-[10px] font-semibold text-[#15803d] bg-white border border-[#cde5d0] px-2 py-0.5 rounded-full">
            {isDuplex ? "Duplex ON" : "Single-sided"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[10px] font-semibold text-[#52685d] block">
              B&W / single page ({result.symbol})
            </span>
            <input
              type="number"
              min={0}
              step={0.25}
              placeholder="0"
              value={cfg.bwSingleRate || ""}
              onChange={(e) =>
                patchCost({ bwSingleRate: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full h-8 rounded-lg border border-[#d6e4d3] bg-white px-2.5 font-measure text-xs"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-semibold text-[#52685d] block">
              Color / single page ({result.symbol})
            </span>
            <input
              type="number"
              min={0}
              step={0.5}
              placeholder="0"
              value={cfg.colorSingleRate || ""}
              onChange={(e) =>
                patchCost({ colorSingleRate: Math.max(0, Number(e.target.value) || 0) })
              }
              className="w-full h-8 rounded-lg border border-[#d6e4d3] bg-white px-2.5 font-measure text-xs"
            />
          </label>
        </div>

        {isDuplex && (
          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#e3ede0]">
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-[#52685d] block">
                B&W front+back / sheet
              </span>
              <input
                type="number"
                min={0}
                step={0.25}
                placeholder="e.g. 3"
                value={cfg.bwDuplexSheetRate || ""}
                onChange={(e) =>
                  patchCost({
                    bwDuplexSheetRate: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full h-8 rounded-lg border border-[#d6e4d3] bg-white px-2.5 font-measure text-xs"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-semibold text-[#52685d] block">
                Color front+back / sheet
              </span>
              <input
                type="number"
                min={0}
                step={0.5}
                placeholder="e.g. 16"
                value={cfg.colorDuplexSheetRate || ""}
                onChange={(e) =>
                  patchCost({
                    colorDuplexSheetRate: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="w-full h-8 rounded-lg border border-[#d6e4d3] bg-white px-2.5 font-measure text-xs"
              />
            </label>
          </div>
        )}
      </div>

      <div className="rounded-xl bg-white border border-[#dce7d8] p-3 space-y-2.5">
        <label className="flex items-center justify-between cursor-pointer">
          <span className="font-bold text-[#1d352a]">Bulk page slabs (e.g. 1–20, 21+)</span>
          <Switch
            size="sm"
            checked={cfg.useBulkSlabs}
            onCheckedChange={(c) => patchCost({ useBulkSlabs: c })}
          />
        </label>

        {cfg.useBulkSlabs && (
          <div className="space-y-2 pt-1.5 border-t border-[#ebf2e8]">
            <div className="grid grid-cols-2 gap-1 bg-[#f1f5f9] p-1 rounded-lg">
              <button
                type="button"
                onClick={() => patchCost({ slabMode: "tiered" })}
                className={`py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                  cfg.slabMode === "tiered"
                    ? "bg-white text-[#1d352a] shadow-xs"
                    : "text-[#52685d]"
                }`}
              >
                Tiered (1–20 + 21+)
              </button>
              <button
                type="button"
                onClick={() => patchCost({ slabMode: "flat" })}
                className={`py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                  cfg.slabMode === "flat"
                    ? "bg-white text-[#1d352a] shadow-xs"
                    : "text-[#52685d]"
                }`}
              >
                Flat bulk rate
              </button>
            </div>

            {cfg.slabs.map((slab) => (
              <div
                key={slab.id}
                className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-1 items-end"
              >
                <label className="space-y-0.5">
                  <span className="text-[9px] text-[#52685d]">From</span>
                  <input
                    type="number"
                    min={1}
                    value={slab.minPages}
                    onChange={(e) =>
                      updateSlab(slab.id, { minPages: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full h-7 rounded-md border border-[#d6e4d3] px-1.5 font-measure text-[11px]"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[9px] text-[#52685d]">To</span>
                  <input
                    type="number"
                    min={slab.minPages}
                    placeholder="∞"
                    value={slab.maxPages ?? ""}
                    onChange={(e) =>
                      updateSlab(slab.id, {
                        maxPages: e.target.value === "" ? null : Number(e.target.value),
                      })
                    }
                    className="w-full h-7 rounded-md border border-[#d6e4d3] px-1.5 font-measure text-[11px]"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[9px] text-[#52685d]">B&W</span>
                  <input
                    type="number"
                    min={0}
                    step={0.25}
                    value={slab.bwRate}
                    onChange={(e) =>
                      updateSlab(slab.id, { bwRate: Math.max(0, Number(e.target.value) || 0) })
                    }
                    className="w-full h-7 rounded-md border border-[#d6e4d3] px-1.5 font-measure text-[11px]"
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[9px] text-[#52685d]">Color</span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    value={slab.colorRate}
                    onChange={(e) =>
                      updateSlab(slab.id, {
                        colorRate: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full h-7 rounded-md border border-[#d6e4d3] px-1.5 font-measure text-[11px]"
                  />
                </label>
                <button
                  type="button"
                  disabled={cfg.slabs.length <= 1}
                  onClick={() => removeSlab(slab.id)}
                  aria-label="Remove slab"
                  className="h-7 w-6 rounded-md text-[#64748b] hover:text-[#dc2626] disabled:opacity-30 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}

            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={addSlab}
              className="w-full rounded-full text-[11px] font-bold gap-1"
            >
              <Plus className="size-3" />
              <span>Add bulk slab</span>
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="text-[10px] font-semibold text-[#52685d] block truncate">
            {binding.visualType === "none" ? "Binding (none)" : `${binding.shortName} / copy`}
          </span>
          <input
            type="number"
            min={0}
            step={1}
            disabled={binding.visualType === "none"}
            placeholder="e.g. 40"
            value={cfg.bindingFeePerCopy || ""}
            onChange={(e) =>
              patchCost({ bindingFeePerCopy: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full h-8 rounded-lg border border-[#d6e4d3] bg-white px-2.5 font-measure text-xs disabled:opacity-50"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] font-semibold text-[#52685d] block truncate">
            Cover / lamination
          </span>
          <input
            type="number"
            min={0}
            step={1}
            placeholder="e.g. 15"
            value={cfg.coverSheetFeePerCopy || ""}
            onChange={(e) =>
              patchCost({ coverSheetFeePerCopy: Math.max(0, Number(e.target.value) || 0) })
            }
            className="w-full h-8 rounded-lg border border-[#d6e4d3] bg-white px-2.5 font-measure text-xs"
          />
        </label>
      </div>

      <div className="rounded-xl bg-[#f7faf5] border border-[#cde5d0] p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#1d352a]">
            <Calculator className="size-3.5 text-[#ea580c]" />
            <span>Your Shop Estimate</span>
          </span>
          <span className="font-measure text-[10px] text-[#52685d]">
            {result.effectivePages}p · {result.totalSheets} sheets
            {blankPages.length > 0
              ? settings.overlays.removeBlankPages
                ? ` (excl. ${blankPages.length} blank)`
                : ` (incl. ${blankPages.length} blank)`
              : ""}
          </span>
        </div>

        {!result.hasRates ? (
          <p className="text-[11px] text-[#52685d] leading-relaxed">
            Enter your local print shop&apos;s rates above (B&W, Color, Front+Back, Bulk Slabs, or Binding) to calculate your exact bill.
          </p>
        ) : (
          <div className="space-y-1.5 pt-1 border-t border-[#dce7d8] text-[11px]">
            {result.bwPages > 0 && (
              <div className="flex justify-between text-[#3d5448]">
                <span>
                  B&W ({result.bwPages}p × {settings.copies})
                </span>
                <span className="font-measure font-semibold">{result.fmt(result.bwTotal)}</span>
              </div>
            )}
            {result.colorPages > 0 && (
              <div className="flex justify-between text-[#3d5448]">
                <span>
                  Color ({result.colorPages}p × {settings.copies})
                </span>
                <span className="font-measure font-semibold">
                  {result.fmt(result.colorTotal)}
                </span>
              </div>
            )}
            {result.bindingTotal > 0 && (
              <div className="flex justify-between text-[#3d5448]">
                <span>
                  {binding.shortName} (×{settings.copies})
                </span>
                <span className="font-measure font-semibold">
                  {result.fmt(result.bindingTotal)}
                </span>
              </div>
            )}
            {result.coverTotal > 0 && (
              <div className="flex justify-between text-[#3d5448]">
                <span>Cover / Lamination (×{settings.copies})</span>
                <span className="font-measure font-semibold">
                  {result.fmt(result.coverTotal)}
                </span>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-1.5 border-t border-[#cde5d0]">
              <span className="font-bold text-[#1d352a]">Total ({settings.copies} copy)</span>
              <span className="font-measure text-lg font-extrabold text-[#ea580c]">
                {result.formattedGrandTotal}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
