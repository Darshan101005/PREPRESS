"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Camera as CameraIcon,
  CheckCircle2,
  CreditCard as CreditCardIcon,
  Crosshair,
  Maximize2,
  Minimize2,
  Move3d,
  RotateCcw,
  Ruler,
  VideoOff,
} from "lucide-react";
import { AnalyzedPage } from "@/lib/preflight-engine";
import {
  formatDimsPair,
  getOrientedDimensionsMm,
  getPaperSpec,
  mmToCm,
  mmToInches,
  PrintSettings,
} from "@/lib/print-standards";
import { useCanvasZoom } from "@/hooks/use-canvas-zoom";
import { StudioZoomBar } from "./studio-zoom-bar";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";

const Desk3DScene = dynamic(
  () => import("./three/desk-3d-scene").then((m) => m.Desk3DScene),
  {
    ssr: false,
    loading: () => (
      <div className="h-[470px] w-full rounded-xl bg-[#edf4eb] border border-[#cde0ca] flex items-center justify-center font-measure text-xs text-[#15803d]">
        Loading WebGL 3D Desk...
      </div>
    ),
  }
);

export type RealSizeMode = "desk" | "ruler" | "camera";

interface RealSizeStudioProps {
  page: AnalyzedPage;
  settings: PrintSettings;
  calibratedPxPerMm: number | null;
  onSaveCalibration: (pxPerMm: number) => void;
  activeMode?: RealSizeMode;
}

const CARD_WIDTH_MM = 85.6;
const CARD_HEIGHT_MM = 53.98;
const DEFAULT_CSS_PX_PER_MM = 96 / 25.4;

export function RealSizeStudio({
  page,
  settings,
  calibratedPxPerMm,
  onSaveCalibration,
  activeMode = "desk",
}: RealSizeStudioProps) {
  const [showRuler, setShowRuler] = useState(false);
  const [showPen, setShowPen] = useState(false);
  const [showCardRef, setShowCardRef] = useState(false);
  const [showPhoneRef, setShowPhoneRef] = useState(false);
  const [showA4Backing, setShowA4Backing] = useState(false);
  const [resetPropsSignal, setResetPropsSignal] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  const [cardWidthPx, setCardWidthPx] = useState<number>(() =>
    Math.round((calibratedPxPerMm ?? DEFAULT_CSS_PX_PER_MM) * CARD_WIDTH_MM)
  );
  const [isCalibrated, setIsCalibrated] = useState<boolean>(Boolean(calibratedPxPerMm));
  const [showCalibrator, setShowCalibrator] = useState<boolean>(!calibratedPxPerMm);
  const rulerZoom = useCanvasZoom({ min: 0.4, max: 2.6, step: 0.15, initialScale: 1 });

  const [measureBox, setMeasureBox] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [isDrawingMeasure, setIsDrawingMeasure] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [overlayOpacity, setOverlayOpacity] = useState<number>(74);
  const [overlayScalePct, setOverlayScalePct] = useState<number>(58);
  const [showCameraA4Guide, setShowCameraA4Guide] = useState<boolean>(true);

  const targetPaper = getPaperSpec(settings.paperSizeId);
  const effectiveOrientation = settings.paperSizeId.startsWith("photo-passport")
    ? "portrait"
    : settings.orientation;
  const targetDims = getOrientedDimensionsMm(targetPaper, effectiveOrientation);
  const sheetWidthMm = targetDims.widthMm;
  const sheetHeightMm = targetDims.heightMm;

  const pxPerMm = cardWidthPx / CARD_WIDTH_MM;
  const trueWidthPx = Math.round(sheetWidthMm * pxPerMm);
  const trueHeightPx = Math.round(sheetHeightMm * pxPerMm);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (activeMode !== "camera") {
      stopCamera();
    }
  }, [activeMode]);

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("Camera API is unavailable in this browser context.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError(
        "Camera permission declined or unavailable. Use 3D Desk or 1:1 Ruler instead."
      );
    }
  };

  const handleMeasureDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (!sheetRef.current) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rulerZoom.scale;
    const y = (e.clientY - rect.top) / rulerZoom.scale;
    setIsDrawingMeasure(true);
    setMeasureBox({ x0: x, y0: y, x1: x, y1: y });
  };

  const handleMeasureMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingMeasure || !sheetRef.current) return;
    e.stopPropagation();
    const rect = sheetRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(trueWidthPx, (e.clientX - rect.left) / rulerZoom.scale));
    const y = Math.max(0, Math.min(trueHeightPx, (e.clientY - rect.top) / rulerZoom.scale));
    setMeasureBox((prev) => (prev ? { ...prev, x1: x, y1: y } : null));
  };

  const measuredWmm = measureBox ? Math.abs(measureBox.x1 - measureBox.x0) / pxPerMm : 0;
  const measuredHmm = measureBox ? Math.abs(measureBox.y1 - measureBox.y0) / pxPerMm : 0;

  const titleMap: Record<RealSizeMode, { title: string; subtitle: string; icon: React.ReactNode }> = {
    desk: {
      title: "Interactive 3D Desk Scale",
      subtitle: "Bring a 30 cm ruler, pen, card, or phone onto the desk and drag them onto your sheet.",
      icon: <Move3d className="size-4 text-[#ea580c]" />,
    },
    ruler: {
      title: "1:1 Credit-Card Calibrated Ruler",
      subtitle: "Lock your screen PPI once, zoom freely, and drag the caliper to measure exact printed mm.",
      icon: <Ruler className="size-4 text-[#16a34a]" />,
    },
    camera: {
      title: "Live Tabletop Camera Overlay",
      subtitle: "Align your sheet over a real desk or photo frame on any phone or laptop.",
      icon: <CameraIcon className="size-4 text-[#16a34a]" />,
    },
  };

  const headerInfo = titleMap[activeMode];
  const anyPropOn = showRuler || showPen || showCardRef || showPhoneRef;

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-white p-4 sm:p-6 flex flex-col gap-4 overflow-y-auto"
          : "sheet-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e4eee0]">
        <div className="flex items-start gap-2.5">
          <div className="mt-0.5">{headerInfo.icon}</div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#1d352a]">{headerInfo.title}</h3>
            <p className="text-xs text-[#52685d]">{headerInfo.subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-measure text-xs font-semibold text-[#15803d] bg-[#ecfdf3] border border-[#bbf7d0] px-2.5 py-1 rounded-full">
            {targetPaper.shortName} · {formatDimsPair(sheetWidthMm, sheetHeightMm, settings.measurementUnit)}
          </span>
          <button
            type="button"
            onClick={() => setIsFullscreen((v) => !v)}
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
        </div>
      </div>

      {activeMode === "desk" && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-3.5 py-2.5 text-xs text-[#3d5448]">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                <Switch checked={showRuler} onCheckedChange={setShowRuler} size="sm" />
                <span>30 cm Ruler</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                <Switch checked={showPen} onCheckedChange={setShowPen} size="sm" />
                <span>Pen (145 mm)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                <Switch checked={showCardRef} onCheckedChange={setShowCardRef} size="sm" />
                <span>EMV Card</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                <Switch checked={showPhoneRef} onCheckedChange={setShowPhoneRef} size="sm" />
                <span>Phone (154 mm)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
                <Switch checked={showA4Backing} onCheckedChange={setShowA4Backing} size="sm" />
                <span>A4 Mat</span>
              </label>
            </div>

            {anyPropOn && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setResetPropsSignal((n) => n + 1)}
                className="rounded-full gap-1 text-[11px] font-bold"
              >
                <RotateCcw className="size-3" />
                <span>Reset objects</span>
              </Button>
            )}
          </div>

          <Desk3DScene
            page={page}
            settings={settings}
            showRuler={showRuler}
            showPen={showPen}
            showCard={showCardRef}
            showPhone={showPhoneRef}
            showA4Outline={showA4Backing}
            resetPropsSignal={resetPropsSignal}
          />
        </div>
      )}

      {activeMode === "ruler" && (
        <div className="space-y-3.5">
          <div className="rounded-xl border border-[#dce7d8] bg-[#f7faf5] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <CreditCardIcon className="size-4 text-[#16a34a] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-[#1d352a] flex flex-wrap items-center gap-2">
                    <span>Screen-to-Millimeter Calibration</span>
                    {isCalibrated && (
                      <span className="inline-flex items-center gap-1 font-measure text-[10px] text-[#15803d] bg-[#dcfce7] px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="size-3" />
                        {pxPerMm.toFixed(2)} px/mm
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#52685d]">
                    Hold any physical debit or ID card (85.6 × 54.0 mm) against the box and match width.
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="xs"
                onClick={() => setShowCalibrator((v) => !v)}
                className="rounded-full"
              >
                {showCalibrator ? "Hide" : "Recalibrate"}
              </Button>
            </div>

            {showCalibrator && (
              <div className="mt-3.5 pt-3.5 border-t border-[#dce7d8] space-y-3">
                <div className="flex items-center justify-center py-3 bg-white rounded-lg border border-dashed border-[#cde0ca]">
                  <div
                    style={{
                      width: `${cardWidthPx}px`,
                      height: `${Math.round((cardWidthPx / CARD_WIDTH_MM) * CARD_HEIGHT_MM)}px`,
                    }}
                    className="rounded-lg border-2 border-[#16a34a] bg-[#f7faf5] p-2.5 flex flex-col justify-between transition-[width,height] duration-75"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-measure text-[9px] font-semibold text-[#15803d]">
                        ISO ID-1 Card
                      </span>
                      <span className="w-6 h-4 rounded-xs bg-[#ffedd5] border border-[#ea580c]/50" />
                    </div>
                    <span className="font-measure text-[10px] text-[#1d352a] text-center font-medium">
                      85.60 × 53.98 mm
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex-1 min-w-[180px]">
                    <Slider
                      aria-label="Match physical card width"
                      min={180}
                      max={500}
                      step={1}
                      value={[cardWidthPx]}
                      onValueChange={(val) => setCardWidthPx(Array.isArray(val) ? val[0] : val)}
                    />
                  </div>
                  <Button
                    size="xs"
                    className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-4 pressable"
                    onClick={() => {
                      onSaveCalibration(pxPerMm);
                      setIsCalibrated(true);
                      setShowCalibrator(false);
                    }}
                  >
                    Lock 1:1 Scale
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fff5eb] border border-[#fdba74] px-3.5 py-2 text-xs text-[#9a3412]">
            <span className="inline-flex items-center gap-1.5">
              <Crosshair className="size-3.5 text-[#ea580c] shrink-0" />
              Drag across any image or heading below to measure its exact printed mm size.
            </span>
            {measureBox && measuredWmm > 2 && (
              <span className="inline-flex items-center gap-2">
                <strong className="font-measure text-[#1d352a] bg-white px-2.5 py-0.5 rounded-full border border-[#fdba74]">
                  {formatDimsPair(measuredWmm, measuredHmm, settings.measurementUnit)}
                </strong>
                <button
                  type="button"
                  onClick={() => setMeasureBox(null)}
                  className="underline text-[11px] font-bold cursor-pointer"
                >
                  Clear
                </button>
              </span>
            )}
          </div>

          <div className="rounded-xl border border-[#d2dacb] overflow-hidden">
            <div
              ref={rulerZoom.containerRef}
              className="relative drafting-mat overflow-auto h-[490px] p-5 flex items-start justify-center"
            >
              <div
                style={{
                  transform: `scale(${rulerZoom.scale})`,
                  transformOrigin: "top center",
                  transition: "transform 140ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
                className="inline-block relative pt-6 pl-6"
              >
                <div
                  style={{ width: `${trueWidthPx}px` }}
                  className="absolute top-0 left-6 h-5 bg-white border border-[#cdd5c7] flex items-end overflow-hidden select-none"
                >
                  {Array.from({ length: Math.ceil(sheetWidthMm / 10) + 1 }).map((_, cm) => (
                    <div
                      key={cm}
                      style={{ width: `${10 * pxPerMm}px` }}
                      className="h-full border-l border-[#99a696] shrink-0 relative"
                    >
                      <span className="absolute top-0.5 left-1 font-measure text-[8px] text-[#52685d]">
                        {cm}
                      </span>
                    </div>
                  ))}
                </div>
                <div
                  style={{ height: `${trueHeightPx}px` }}
                  className="absolute top-6 left-0 w-5 bg-white border border-[#cdd5c7] flex flex-col overflow-hidden select-none"
                >
                  {Array.from({ length: Math.ceil(sheetHeightMm / 10) + 1 }).map((_, cm) => (
                    <div
                      key={cm}
                      style={{ height: `${10 * pxPerMm}px` }}
                      className="w-full border-t border-[#99a696] shrink-0 relative"
                    >
                      <span className="absolute top-0.5 left-0.5 font-measure text-[8px] text-[#52685d]">
                        {cm}
                      </span>
                    </div>
                  ))}
                </div>

                <div
                  ref={sheetRef}
                  data-no-pan="true"
                  onPointerDown={handleMeasureDown}
                  onPointerMove={handleMeasureMove}
                  onPointerUp={() => setIsDrawingMeasure(false)}
                  style={{ width: `${trueWidthPx}px`, height: `${trueHeightPx}px` }}
                  className="relative bg-white sheet-elevated cursor-crosshair select-none touch-none"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={page.previewDataUrl}
                    alt="1:1 physical print preview"
                    draggable={false}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                  {measureBox && (
                    <div
                      style={{
                        left: `${Math.min(measureBox.x0, measureBox.x1)}px`,
                        top: `${Math.min(measureBox.y0, measureBox.y1)}px`,
                        width: `${Math.abs(measureBox.x1 - measureBox.x0)}px`,
                        height: `${Math.abs(measureBox.y1 - measureBox.y0)}px`,
                      }}
                      className="absolute border-2 border-[#ea580c] bg-[#ea580c]/15 pointer-events-none flex items-center justify-center"
                    >
                      {measuredWmm > 8 && (
                        <span className="rounded-full bg-white border border-[#fdba74] text-[#9a3412] px-2.5 py-0.5 font-measure text-[10px] font-bold whitespace-nowrap shadow-xs">
                          {formatDimsPair(measuredWmm, measuredHmm, settings.measurementUnit)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <StudioZoomBar
              percent={rulerZoom.percent}
              onZoomOut={rulerZoom.zoomOut}
              onZoomIn={rulerZoom.zoomIn}
              onReset={rulerZoom.resetZoom}
              hint="Scroll to zoom · Caliper stays exact in mm at any zoom"
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
              extraAction={
                <button
                  type="button"
                  onClick={() => rulerZoom.setScaleDirect(1)}
                  className={`h-8 px-2.5 rounded-full border text-[11px] font-bold transition-colors cursor-pointer ${
                    rulerZoom.percent === 100
                      ? "bg-[#ecfdf3] border-[#86efac] text-[#15803d]"
                      : "bg-white border-[#d6e4d3] text-[#52685d] hover:border-[#16a34a]"
                  }`}
                >
                  1:1 True
                </button>
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between text-[11px] text-[#52685d]">
            <span className="font-measure">
              Target sheet ({targetPaper.shortName}): {formatDimsPair(sheetWidthMm, sheetHeightMm, settings.measurementUnit)}{" "}
              ({mmToCm(sheetWidthMm)} × {mmToCm(sheetHeightMm)} cm · {mmToInches(sheetWidthMm)} ×{" "}
              {mmToInches(sheetHeightMm)} in)
            </span>
          </div>
        </div>
      )}

      {activeMode === "camera" && (() => {
        const isPageLandscape = sheetWidthMm > sheetHeightMm;
        const sheetName = targetPaper.shortName;
        const refW = Math.round(sheetWidthMm);
        const refH = Math.round(sheetHeightMm);
        const outerAspect = sheetWidthMm / Math.max(1, sheetHeightMm);
        const innerWidthPct = 100;
        const innerHeightPct = 100;
        const showCornerGuide = showCameraA4Guide;

        return (
          <div className={isFullscreen ? "flex-1 flex flex-col gap-3 min-h-0" : "space-y-3.5"}>
            <div
              className={`rounded-xl border border-[#cde0ca] bg-gradient-to-br from-[#ecfdf3] via-white to-[#fff5eb] overflow-hidden relative flex flex-col items-center justify-center ${
                isFullscreen ? "flex-1 min-h-[62vh]" : "min-h-[440px]"
              }`}
            >
              {cameraActive ? (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    autoPlay
                    className={`w-full object-cover ${
                      isFullscreen ? "h-full min-h-[62vh]" : "h-[460px]"
                    }`}
                  />

                  <div className="absolute top-3 left-3 z-20 rounded-full bg-white/90 backdrop-blur-sm border border-[#cde0ca] px-3 py-1 text-[11px] font-semibold text-[#1d352a] shadow-xs">
                    {showCornerGuide
                      ? `Place a real ${sheetName} sheet under camera & match the green corners (${formatDimsPair(sheetWidthMm, sheetHeightMm, settings.measurementUnit)})`
                      : `Match the frame to a real sheet (${formatDimsPair(sheetWidthMm, sheetHeightMm, settings.measurementUnit)})`}
                  </div>

                  <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsFullscreen((v) => !v)}
                      aria-label={isFullscreen ? "Minimize camera" : "Expand camera to full screen"}
                      title={isFullscreen ? "Minimize (Esc)" : "Full screen camera"}
                      className={`h-8 px-3 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer ${
                        isFullscreen
                          ? "bg-[#ea580c] border-[#ea580c] text-white hover:bg-[#f97316]"
                          : "bg-white/95 border-[#cde0ca] text-[#1d352a] hover:border-[#ea580c] hover:text-[#ea580c]"
                      }`}
                    >
                      {isFullscreen ? (
                        <>
                          <Minimize2 className="size-3.5" />
                          <span>Minimize</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="size-3.5" />
                          <span>Full screen</span>
                        </>
                      )}
                    </button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={stopCamera}
                      className="h-8 rounded-full gap-1.5 px-3 text-xs font-bold shadow-sm"
                    >
                      <VideoOff className="size-3.5" />
                      <span>Stop</span>
                    </Button>
                  </div>

                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none p-4">
                    <div
                      style={{
                        width: `${overlayScalePct}%`,
                        maxHeight: "88%",
                        aspectRatio: `${outerAspect}`,
                      }}
                      className={`relative flex items-center justify-center ${
                        showCornerGuide
                          ? "border-2 border-dashed border-[#16a34a] bg-[#16a34a]/5"
                          : ""
                      }`}
                    >
                      {showCornerGuide && (
                        <>
                          <span className="absolute -top-0.5 -left-0.5 w-4 h-4 border-t-[3px] border-l-[3px] border-[#16a34a]" />
                          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 border-t-[3px] border-r-[3px] border-[#16a34a]" />
                          <span className="absolute -bottom-0.5 -left-0.5 w-4 h-4 border-b-[3px] border-l-[3px] border-[#16a34a]" />
                          <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 border-b-[3px] border-r-[3px] border-[#16a34a]" />
                          <span className="absolute -top-6 left-1/2 -translate-x-1/2 rounded-full bg-[#15803d] text-white px-2 py-0.5 font-measure text-[10px] font-bold whitespace-nowrap shadow-xs">
                            {sheetName} ({refW} × {refH} mm · {isPageLandscape ? "Landscape" : "Portrait"})
                          </span>
                        </>
                      )}

                      <div
                        style={{
                          width: `${innerWidthPct}%`,
                          height: `${innerHeightPct}%`,
                          opacity: overlayOpacity / 100,
                        }}
                        className="relative bg-white border-2 border-[#ea580c] overflow-hidden shadow-md"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={page.previewDataUrl}
                          alt="Camera scale overlay"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="p-8 text-center max-w-md space-y-3.5">
                  <div className="mx-auto size-12 rounded-2xl bg-white border border-[#cde5d0] shadow-xs flex items-center justify-center text-[#16a34a]">
                    <CameraIcon className="size-6" />
                  </div>
                  <h4 className="font-display text-[#1d352a] font-bold text-base">
                    Universal Camera Paper Overlay
                  </h4>
                  <p className="text-xs text-[#52685d] leading-relaxed">
                    Place a real blank {sheetName} sheet ({refW} × {refH} mm) on your desk, match the green corner guide in full screen, and see the exact physical print size in real time.
                  </p>
                  {cameraError && (
                    <p className="text-xs text-[#9a3412] bg-[#fff5eb] border border-[#fdba74] rounded-xl p-2.5">
                      {cameraError}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <Button
                      onClick={() => {
                        setIsFullscreen(true);
                        void startCamera();
                      }}
                      className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-6 gap-2 shadow-sm pressable"
                    >
                      <Maximize2 className="size-4" />
                      <span>Launch full-screen camera</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void startCamera()}
                      className="rounded-full border-[#cde0ca] bg-white hover:bg-[#ecfdf3] text-[#15803d] font-bold px-4 gap-1.5"
                    >
                      <CameraIcon className="size-3.5" />
                      <span>Inline view</span>
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {cameraActive && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center bg-[#f7faf5] rounded-xl p-3.5 border border-[#dce7d8] shrink-0">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-[#3d5448]">
                    <span>Match A4 sheet scale</span>
                    <span className="font-measure text-[#1d352a]">{overlayScalePct}%</span>
                  </div>
                  <Slider
                    aria-label="Camera overlay scale"
                    min={20}
                    max={94}
                    step={1}
                    value={[overlayScalePct]}
                    onValueChange={(v) => setOverlayScalePct(Array.isArray(v) ? v[0] : v)}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-medium text-[#3d5448]">
                    <span>Overlay opacity</span>
                    <span className="font-measure text-[#1d352a]">{overlayOpacity}%</span>
                  </div>
                  <Slider
                    aria-label="Camera overlay opacity"
                    min={20}
                    max={100}
                    step={1}
                    value={[overlayOpacity]}
                    onValueChange={(v) => setOverlayOpacity(Array.isArray(v) ? v[0] : v)}
                  />
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1d352a] cursor-pointer">
                    <Switch
                      size="sm"
                      checked={showCameraA4Guide}
                      onCheckedChange={setShowCameraA4Guide}
                    />
                    <span>{sheetName} corner guide</span>
                  </label>
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
