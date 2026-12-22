"use client";

import React, { useMemo, useState } from "react";
import { BarChart2, Layers, Table2, TrendingUp } from "lucide-react";

export interface DailySeriesPoint {
  day: string;
  visitors: number;
  views: number;
  runs: number;
}

type ChartViewMode = "grouped" | "line" | "stacked" | "table";
type RangeDisplayMode = "active" | "14d";

interface OverviewTrafficChartProps {
  series: DailySeriesPoint[];
}

function formatShortDay(isoDay: string): string {
  const parts = isoDay.split("-");
  if (parts.length !== 3) return isoDay;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(d);
}

function buildFull14Days(series: DailySeriesPoint[]): DailySeriesPoint[] {
  const byDay = new Map(series.map((p) => [p.day, p]));
  const result: DailySeriesPoint[] = [];
  const base = new Date();
  for (let offset = 13; offset >= 0; offset--) {
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() - offset);
    const y = dt.getFullYear();
    const m = dt.getMonth() + 1;
    const d = dt.getDate();
    const key = `${y}-${m < 10 ? "0" + m : m}-${d < 10 ? "0" + d : d}`;
    result.push(byDay.get(key) || { day: key, visitors: 0, views: 0, runs: 0 });
  }
  return result;
}

function niceScaleMax(rawMax: number): number {
  if (rawMax <= 4) return 4;
  if (rawMax <= 10) return Math.ceil(rawMax / 2) * 2;
  if (rawMax <= 25) return Math.ceil(rawMax / 5) * 5;
  if (rawMax <= 100) return Math.ceil(rawMax / 10) * 10;
  return Math.ceil(rawMax / 25) * 25;
}

export function OverviewTrafficChart({ series }: OverviewTrafficChartProps) {
  const [mode, setMode] = useState<ChartViewMode>("grouped");
  const [rangeMode, setRangeMode] = useState<RangeDisplayMode>("active");
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const data = useMemo(() => {
    if (rangeMode === "14d") return buildFull14Days(series);
    return series;
  }, [series, rangeMode]);

  const totals = useMemo(() => {
    return series.reduce(
      (acc, d) => ({
        visitors: acc.visitors + d.visitors,
        views: acc.views + d.views,
        runs: acc.runs + d.runs,
      }),
      { visitors: 0, views: 0, runs: 0 }
    );
  }, [series]);

  const maxGrouped = useMemo(
    () => niceScaleMax(Math.max(1, ...data.map((d) => Math.max(d.visitors, d.runs)))),
    [data]
  );

  const maxStacked = useMemo(
    () => niceScaleMax(Math.max(1, ...data.map((d) => d.visitors + d.runs))),
    [data]
  );

  const activeMax = mode === "stacked" ? maxStacked : maxGrouped;
  const yTicks = useMemo(
    () => [activeMax, Math.round(activeMax * 0.75), Math.round(activeMax * 0.5), Math.round(activeMax * 0.25), 0],
    [activeMax]
  );

  const hoveredPoint = useMemo(
    () => data.find((d) => d.day === hoveredDay) || null,
    [data, hoveredDay]
  );

  const svgWidth = 640;
  const svgHeight = 205;
  const padL = 36;
  const padR = 24;
  const padT = 26;
  const padB = 30;
  const plotW = svgWidth - padL - padR;
  const plotH = svgHeight - padT - padB;

  const lineCoords = useMemo(() => {
    if (data.length === 0) return [];
    return data.map((d, idx) => {
      const x =
        data.length === 1
          ? padL + plotW / 2
          : data.length <= 4
            ? padL + ((idx + 0.5) / data.length) * plotW
            : padL + (idx / (data.length - 1)) * plotW;
      const yVis = padT + plotH - (d.visitors / maxGrouped) * plotH;
      const yRun = padT + plotH - (d.runs / maxGrouped) * plotH;
      return { ...d, x, yVis, yRun };
    });
  }, [data, maxGrouped, plotH, plotW]);

  const visitorsLinePath = lineCoords
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.yVis.toFixed(1)}`)
    .join(" ");

  const visitorsAreaPath =
    lineCoords.length >= 2
      ? `${visitorsLinePath} L ${lineCoords[lineCoords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${lineCoords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : "";

  const runsLinePath = lineCoords
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.yRun.toFixed(1)}`)
    .join(" ");

  return (
    <div className="lg:col-span-8 rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col justify-between gap-4 shadow-2xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
            Daily Visitors &amp; Preflight Runs (Last 14 Days)
          </h2>
          <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] text-[#52685d]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#16a34a]" />
              Visitors <strong className="font-measure text-[#1d352a]">{totals.visitors}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#ea580c]" />
              Tool Checks <strong className="font-measure text-[#1d352a]">{totals.runs}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-[#94a3b8]" />
              Page Views <strong className="font-measure text-[#1d352a]">{totals.views}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode !== "table" && (
            <div className="inline-flex items-center rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setRangeMode("active")}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  rangeMode === "active"
                    ? "bg-white text-[#1d352a] shadow-2xs"
                    : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                Active
              </button>
              <button
                type="button"
                onClick={() => setRangeMode("14d")}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  rangeMode === "14d"
                    ? "bg-white text-[#1d352a] shadow-2xs"
                    : "text-[#52685d] hover:text-[#1d352a]"
                }`}
              >
                14 Days
              </button>
            </div>
          )}

          <div
            role="tablist"
            aria-label="Chart visualization mode"
            className="inline-flex items-center rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-0.5 text-[11px] font-bold"
          >
            {(
              [
                { id: "grouped", label: "Bars", icon: BarChart2 },
                { id: "line", label: "Trend", icon: TrendingUp },
                { id: "stacked", label: "Stacked", icon: Layers },
                { id: "table", label: "Table", icon: Table2 },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const isSelected = mode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setMode(opt.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                    isSelected
                      ? "bg-[#ea580c] text-white shadow-2xs"
                      : "text-[#52685d] hover:text-[#1d352a]"
                  }`}
                >
                  <Icon className="size-3.5" />
                  <span className="hidden sm:inline">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {series.length === 0 ? (
        <p className="text-xs text-[#52685d] py-12 text-center">No visitor data recorded yet.</p>
      ) : mode === "table" ? (
        <div className="max-h-[250px] overflow-y-auto rounded-xl border border-[#edf3eb] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-[#f7faf5] border-b border-[#edf3eb] text-[10px] uppercase tracking-wider text-[#52685d]">
              <tr>
                <th className="py-2.5 px-3 font-bold">Date</th>
                <th className="py-2.5 px-3 font-bold text-right">Visitors</th>
                <th className="py-2.5 px-3 font-bold text-right">Page Views</th>
                <th className="py-2.5 px-3 font-bold text-right">Tool Checks</th>
                <th className="py-2.5 px-3 font-bold text-right">Check Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f6ef]">
              {[...series].reverse().map((d) => {
                const rate = d.visitors > 0 ? Math.round((d.runs / d.visitors) * 100) : 0;
                return (
                  <tr key={d.day} className="hover:bg-[#fafcf8]">
                    <td className="py-2.5 px-3 font-semibold text-[#1d352a]">
                      {formatShortDay(d.day)}
                      <span className="ml-1.5 font-measure text-[10px] text-[#64748b]">{d.day}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-measure font-bold text-[#15803d]">
                      {d.visitors}
                    </td>
                    <td className="py-2.5 px-3 text-right font-measure text-[#52685d]">{d.views}</td>
                    <td className="py-2.5 px-3 text-right font-measure font-bold text-[#ea580c]">
                      {d.runs}
                    </td>
                    <td className="py-2.5 px-3 text-right font-measure text-[#52685d]">{rate}%</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : mode === "line" ? (
        <div className="relative">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-[220px] overflow-visible select-none"
            role="img"
            aria-label="Daily visitors and preflight checks trend chart"
          >
            <defs>
              <linearGradient id="prepressVisFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#16a34a" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#16a34a" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {yTicks.map((tick, idx) => {
              const y = padT + (idx / (yTicks.length - 1)) * plotH;
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    x2={svgWidth - padR}
                    y1={y}
                    y2={y}
                    stroke="#e8f0e6"
                    strokeDasharray={idx === yTicks.length - 1 ? undefined : "3 3"}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-[#64748b] text-[10px] font-measure"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {visitorsAreaPath && <path d={visitorsAreaPath} fill="url(#prepressVisFill)" />}

            {lineCoords.length >= 2 && (
              <>
                <path
                  d={visitorsLinePath}
                  fill="none"
                  stroke="#16a34a"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={runsLinePath}
                  fill="none"
                  stroke="#ea580c"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}

            {lineCoords.map((p) => {
              const isHov = hoveredDay === p.day;
              const showLabel = data.length <= 8 || p.visitors > 0 || p.runs > 0 || isHov;
              return (
                <g
                  key={p.day}
                  onMouseEnter={() => setHoveredDay(p.day)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="cursor-pointer"
                >
                  {isHov && (
                    <line
                      x1={p.x}
                      x2={p.x}
                      y1={padT}
                      y2={padT + plotH}
                      stroke="#cbd5e1"
                      strokeDasharray="3 3"
                    />
                  )}
                  <circle
                    cx={p.x}
                    cy={p.yVis}
                    r={isHov ? 5.5 : 4}
                    fill="#16a34a"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  {showLabel && (
                    <text
                      x={p.x}
                      y={p.yVis - 9}
                      textAnchor="middle"
                      className="fill-[#15803d] text-[10px] font-measure font-extrabold"
                    >
                      {p.visitors}
                    </text>
                  )}
                  <circle
                    cx={p.x}
                    cy={p.yRun}
                    r={isHov ? 5.5 : 4}
                    fill="#ea580c"
                    stroke="#ffffff"
                    strokeWidth="2"
                  />
                  {showLabel && Math.abs(p.yVis - p.yRun) > 16 && (
                    <text
                      x={p.x}
                      y={p.yRun - 8}
                      textAnchor="middle"
                      className="fill-[#ea580c] text-[10px] font-measure font-extrabold"
                    >
                      {p.runs}
                    </text>
                  )}
                  <text
                    x={p.x}
                    y={svgHeight - 8}
                    textAnchor="middle"
                    className={`text-[10px] font-measure ${isHov ? "fill-[#1d352a] font-bold" : "fill-[#52685d]"}`}
                  >
                    {data.length <= 7 ? formatShortDay(p.day) : p.day.slice(5)}
                  </text>
                </g>
              );
            })}
          </svg>

          <div className="mt-1 min-h-[26px] flex items-center justify-between text-[11px] text-[#52685d] bg-[#f7faf5] border border-[#edf3eb] rounded-xl px-3 py-1">
            {hoveredPoint ? (
              <>
                <span className="font-bold text-[#1d352a]">{formatShortDay(hoveredPoint.day)} ({hoveredPoint.day})</span>
                <span className="font-measure flex items-center gap-3">
                  <strong className="text-[#15803d]">{hoveredPoint.visitors} visitors</strong>
                  <strong className="text-[#ea580c]">{hoveredPoint.runs} checks</strong>
                  <span>{hoveredPoint.views} views</span>
                </span>
              </>
            ) : (
              <span>Hover any date point to inspect visitors, tool checks, and page views.</span>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative flex gap-2.5 pt-5">
            <div className="flex flex-col justify-between h-[156px] text-right font-measure text-[10px] text-[#64748b] w-7 shrink-0">
              {yTicks.map((t, i) => (
                <span key={i} className="leading-none">
                  {t}
                </span>
              ))}
            </div>

            <div className="relative flex-1 min-w-0 pb-6">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[156px] flex flex-col justify-between">
                {yTicks.map((_, i) => (
                  <div
                    key={i}
                    className={`w-full border-t ${
                      i === yTicks.length - 1 ? "border-[#dce7d8]" : "border-dashed border-[#edf3eb]"
                    }`}
                  />
                ))}
              </div>

              <div
                className={`relative z-10 flex items-end h-[156px] px-2 ${
                  data.length <= 5 ? "justify-center gap-8 sm:gap-12" : "justify-between gap-1.5 sm:gap-2"
                }`}
              >
                {data.map((d) => {
                  const isHov = hoveredDay === d.day;
                  const plotPx = 156;
                  const visPx = d.visitors > 0 ? Math.max(6, Math.round((d.visitors / activeMax) * plotPx)) : 2;
                  const runPx = d.runs > 0 ? Math.max(6, Math.round((d.runs / activeMax) * plotPx)) : 2;
                  const totalStack = d.visitors + d.runs;
                  const stackPx = totalStack > 0 ? Math.max(8, Math.round((totalStack / activeMax) * plotPx)) : 2;
                  const barWidthClass =
                    data.length <= 4
                      ? "w-8 sm:w-10"
                      : data.length <= 8
                        ? "w-5 sm:w-6"
                        : "w-2.5 sm:w-3.5";

                  return (
                    <div
                      key={d.day}
                      onMouseEnter={() => setHoveredDay(d.day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className={`relative flex flex-col items-center h-full justify-end ${
                        data.length <= 5 ? "w-auto min-w-[76px]" : "flex-1 min-w-0"
                      }`}
                    >
                      {mode === "grouped" ? (
                        <div className="flex items-end justify-center gap-1.5 h-full w-full">
                          <div className="flex flex-col items-center justify-end">
                            <span
                              className={`font-measure text-[10px] font-extrabold mb-1 leading-none ${
                                d.visitors > 0 ? "text-[#15803d]" : "text-[#94a3b8]"
                              }`}
                            >
                              {d.visitors}
                            </span>
                            <div
                              style={{ height: `${visPx}px` }}
                              className={`${barWidthClass} rounded-t-md transition-all ${
                                d.visitors > 0
                                  ? isHov
                                    ? "bg-[#15803d]"
                                    : "bg-[#16a34a]"
                                  : "bg-[#dce7d8]"
                              }`}
                            />
                          </div>

                          <div className="flex flex-col items-center justify-end">
                            <span
                              className={`font-measure text-[10px] font-extrabold mb-1 leading-none ${
                                d.runs > 0 ? "text-[#ea580c]" : "text-[#94a3b8]"
                              }`}
                            >
                              {d.runs}
                            </span>
                            <div
                              style={{ height: `${runPx}px` }}
                              className={`${barWidthClass} rounded-t-md transition-all ${
                                d.runs > 0
                                  ? isHov
                                    ? "bg-[#c2410c]"
                                    : "bg-[#ea580c]"
                                  : "bg-[#fed7aa]/60"
                              }`}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-end w-full">
                          <span
                            className={`font-measure text-[10px] font-extrabold mb-1 leading-none ${
                              totalStack > 0 ? "text-[#1d352a]" : "text-[#94a3b8]"
                            }`}
                          >
                            {totalStack}
                          </span>
                          <div
                            style={{ height: `${stackPx}px` }}
                            className={`${data.length <= 4 ? "w-12 sm:w-14" : "w-5 sm:w-7"} rounded-t-md overflow-hidden flex flex-col justify-end transition-all`}
                          >
                            {d.runs > 0 && (
                              <div
                                style={{ height: `${(d.runs / Math.max(1, totalStack)) * 100}%` }}
                                className="w-full bg-[#ea580c] min-h-[3px]"
                              />
                            )}
                            {d.visitors > 0 && (
                              <div
                                style={{ height: `${(d.visitors / Math.max(1, totalStack)) * 100}%` }}
                                className="w-full bg-[#16a34a] min-h-[3px]"
                              />
                            )}
                            {totalStack === 0 && <div className="w-full h-full bg-[#dce7d8]" />}
                          </div>
                        </div>
                      )}

                      <span
                        className={`absolute -bottom-6 font-measure text-[10px] whitespace-nowrap ${
                          isHov ? "text-[#1d352a] font-bold" : "text-[#52685d]"
                        }`}
                      >
                        {data.length <= 7 ? formatShortDay(d.day) : d.day.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="min-h-[28px] flex items-center justify-between text-[11px] text-[#52685d] bg-[#f7faf5] border border-[#edf3eb] rounded-xl px-3 py-1">
            {hoveredPoint ? (
              <>
                <span className="font-bold text-[#1d352a]">
                  {formatShortDay(hoveredPoint.day)} ({hoveredPoint.day})
                </span>
                <span className="font-measure flex items-center gap-3">
                  <strong className="text-[#15803d]">{hoveredPoint.visitors} visitors</strong>
                  <strong className="text-[#ea580c]">{hoveredPoint.runs} checks</strong>
                  <span>{hoveredPoint.views} views</span>
                </span>
              </>
            ) : (
              <span>Hover any day column to see exact visitors, tool checks, and page views.</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
