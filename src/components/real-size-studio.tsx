"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Camera as CameraIcon,
  CheckCircle2,
  CreditCard as CreditCardIcon,
  Crosshair,
  Maximize2,
  Move3d,
  Ruler,
  VideoOff,
} from "lucide-react";
import { AnalyzedPage } from "@/lib/preflight-engine";
import { mmToCm, mmToInches, PrintSettings } from "@/lib/print-standards";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";

const Desk3DScene = dynamic(
  () => import("./three/desk-3d-scene").then((m) => m.Desk3DScene),
  {
    ssr: false,
    loading: () => (
      <div className="h-[460px] w-full rounded-xl bg-[#edf4eb] border border-[#cde0ca] flex items-center justify-center font-measure text-xs text-[#15803d]">
        Loading WebGL 3D PBR Desk...
      </div>
    ),
  }
);

interface RealSizeStudioProps {
  page: AnalyzedPage;
  settings: PrintSettings;
  calibratedPxPerMm: number | null;
  onSaveCalibration: (pxPerMm: number) => void;
}

const CARD_WIDTH_MM = 85.6;
const CARD_HEIGHT_MM = 53.98;
const DEFAULT_CSS_PX_PER_MM = 96 / 25.4;

export function RealSizeStudio({
  page,
  settings,
  calibratedPxPerMm,
  onSaveCalibration,
}: RealSizeStudioProps) {
  const [subTab, setSubTab] = useState("desk-3d");

  // Real 3D PBR Desk prop toggles
  const [showPen, setShowPen] = useState(true);
  const [showCardRef, setShowCardRef] = useState(true);
  const [showPhoneRef, setShowPhoneRef] = useState(true);
  const [showA4Backing, setShowA4Backing] = useState(true);

  // 1:1 Credit Card Screen Calibration
  const [cardWidthPx, setCardWidthPx] = useState<number>(() =>
    Math.round((calibratedPxPerMm ?? DEFAULT_CSS_PX_PER_MM) * CARD_WIDTH_MM)
  );
  const [isCalibrated, setIsCalibrated] = useState<boolean>(Boolean(calibratedPxPerMm));
  const [showCalibrator, setShowCalibrator] = useState<boolean>(!calibratedPxPerMm);

  const [measureBox, setMeasureBox] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const [isDrawingMeasure, setIsDrawingMeasure] = useState(false);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  // Camera Paper Overlay
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [overlayOpacity, setOverlayOpacity] = useState<number>(74);
  const [overlayScalePct, setOverlayScalePct] = useState<number>(58);

  const pxPerMm = cardWidthPx / CARD_WIDTH_MM;
  const trueWidthPx = Math.round(page.widthMm * pxPerMm);
  const trueHeightPx = Math.round(page.heightMm * pxPerMm);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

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
        "Camera permission declined or unavailable. Use WebGL 3D Desk or 1:1 Card Scale instead."
      );
    }
  };

  const handleMeasureDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sheetRef.current) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setIsDrawingMeasure(true);
    setMeasureBox({ x0: x, y0: y, x1: x, y1: y });
  };

  const handleMeasureMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingMeasure || !sheetRef.current) return;
    const rect = sheetRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
    setMeasureBox((prev) => (prev ? { ...prev, x1: x, y1: y } : null));
  };

  const measuredWmm = measureBox ? Math.abs(measureBox.x1 - measureBox.x0) / pxPerMm : 0;
  const measuredHmm = measureBox ? Math.abs(measureBox.y1 - measureBox.y0) / pxPerMm : 0;

  return (
    <div className="sheet-card rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-[#0f1f18]">
            WebGL 3D Desk & True Physical Scale
          </h3>
          <p className="text-xs text-[#4e5d55]">
            Compare exact physical print size beside real 3D PBR desk objects or calibrate 1:1 on screen.
          </p>
        </div>
        <span className="font-measure text-xs text-[#15803d] bg-[#e9f5ec] px-2.5 py-1 rounded-md">
          {page.widthMm} × {page.heightMm} mm
        </span>
      </div>

      <Tabs
        value={subTab}
        onValueChange={(val) => {
          setSubTab(val);
          if (val !== "camera") stopCamera();
        }}
        className="w-full"
      >
        <TabsList className="grid w-full grid-cols-3 bg-[#eceee6] p-1 rounded-xl h-auto gap-1">
          <TabsTrigger
            value="desk-3d"
            className="rounded-lg py-2 px-2 text-xs font-semibold data-active:bg-white data-active:text-[#0f1f18]"
          >
            <Move3d className="size-3.5 text-[#ea580c] shrink-0" />
            <span>3D PBR Desk</span>
          </TabsTrigger>
          <TabsTrigger
            value="true-scale"
            className="rounded-lg py-2 px-2 text-xs font-semibold data-active:bg-white data-active:text-[#0f1f18]"
          >
            <Ruler className="size-3.5 text-[#15803d] shrink-0" />
            <span>1:1 Caliper</span>
          </TabsTrigger>
          <TabsTrigger
            value="camera"
            className="rounded-lg py-2 px-2 text-xs font-semibold data-active:bg-white data-active:text-[#0f1f18]"
          >
            <CameraIcon className="size-3.5 text-[#15803d] shrink-0" />
            <span>Camera</span>
          </TabsTrigger>
        </TabsList>

        {/* MODE 1: REAL WEBGL THREE.JS PBR 3D DESK */}
        <TabsContent value="desk-3d" className="mt-4 space-y-3.5">
          <div className="flex flex-wrap items-center gap-4 rounded-xl bg-[#fbfcf8] border border-[#dde3d7] px-3.5 py-2.5 text-xs text-[#3b4a42]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
              <Switch checked={showPen} onCheckedChange={setShowPen} size="sm" />
              <span>3D Pen (145 mm)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
              <Switch checked={showCardRef} onCheckedChange={setShowCardRef} size="sm" />
              <span>3D EMV Card (85.6 mm)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
              <Switch checked={showPhoneRef} onCheckedChange={setShowPhoneRef} size="sm" />
              <span>3D Phone (154 mm)</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium">
              <Switch checked={showA4Backing} onCheckedChange={setShowA4Backing} size="sm" />
              <span>A4 Mat</span>
            </label>
          </div>

          <Desk3DScene
            page={page}
            settings={settings}
            showPen={showPen}
            showCard={showCardRef}
            showPhone={showPhoneRef}
            showA4Outline={showA4Backing}
          />
        </TabsContent>

        {/* MODE 2: 1:1 CREDIT CARD SCREEN CALIBRATION + DRAG CALIPER */}
        <TabsContent value="true-scale" className="mt-4 space-y-3.5">
          <div className="rounded-xl border border-[#dde3d7] bg-[#fbfcf8] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <CreditCardIcon className="size-4 text-[#15803d] shrink-0" />
                <div>
                  <div className="text-xs font-bold text-[#0f1f18] flex flex-wrap items-center gap-2">
                    <span>Screen-to-Millimeter Calibration</span>
                    {isCalibrated && (
                      <span className="inline-flex items-center gap-1 font-measure text-[10px] text-[#15803d] bg-[#dcfce7] px-2 py-0.5 rounded">
                        <CheckCircle2 className="size-3" />
                        {pxPerMm.toFixed(2)} px/mm
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#4e5d55]">
                    Hold any physical debit or ID card (85.6 × 54.0 mm) against the box and match width.
                  </p>
                </div>
              </div>
              <Button variant="outline" size="xs" onClick={() => setShowCalibrator((v) => !v)}>
                {showCalibrator ? "Hide" : "Recalibrate"}
              </Button>
            </div>

            {showCalibrator && (
              <div className="mt-3.5 pt-3.5 border-t border-[#dde3d7] space-y-3">
                <div className="flex items-center justify-center py-3 bg-[#f2f4ed] rounded-lg border border-dashed border-[#c4cebe]">
                  <div
                    style={{
                      width: `${cardWidthPx}px`,
                      height: `${Math.round((cardWidthPx / CARD_WIDTH_MM) * CARD_HEIGHT_MM)}px`,
                    }}
                    className="rounded-lg border-2 border-[#15803d] bg-white p-2.5 flex flex-col justify-between transition-[width,height] duration-75"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-measure text-[9px] font-semibold text-[#14532d]">
                        ISO ID-1 Card
                      </span>
                      <span className="w-6 h-4 rounded-xs bg-[#ffedd5] border border-[#ea580c]/50" />
                    </div>
                    <span className="font-measure text-[10px] text-[#0f1f18] text-center font-medium">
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
                    className="bg-[#16a34a] hover:bg-[#15803d] text-white pressable"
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

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fff4eb] border border-[#f5d0b5] px-3 py-2 text-xs text-[#7c2d12]">
            <span className="inline-flex items-center gap-1.5">
              <Crosshair className="size-3.5 text-[#ea580c] shrink-0" />
              Drag across any image or heading below to measure its exact printed mm size.
            </span>
            {measureBox && measuredWmm > 2 && (
              <span className="inline-flex items-center gap-2">
                <strong className="font-measure text-[#0f1f18] bg-white px-2 py-0.5 rounded border border-[#f5d0b5]">
                  {measuredWmm.toFixed(1)} × {measuredHmm.toFixed(1)} mm ({mmToCm(measuredWmm)} ×{" "}
                  {mmToCm(measuredHmm)} cm)
                </strong>
                <button
                  type="button"
                  onClick={() => setMeasureBox(null)}
                  className="underline text-[11px] font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </span>
            )}
          </div>

          <div className="relative rounded-xl border border-[#d2dacb] drafting-mat overflow-auto max-h-[480px] p-5">
            <div className="inline-block relative pt-6 pl-6">
              <div
                style={{ width: `${trueWidthPx}px` }}
                className="absolute top-0 left-6 h-5 bg-white border border-[#cdd5c7] flex items-end overflow-hidden select-none"
              >
                {Array.from({ length: Math.ceil(page.widthMm / 10) }).map((_, cm) => (
                  <div
                    key={cm}
                    style={{ width: `${10 * pxPerMm}px` }}
                    className="h-full border-l border-[#99a696] shrink-0 relative"
                  >
                    <span className="absolute top-0.5 left-1 font-measure text-[8px] text-[#4e5d55]">
                      {cm}
                    </span>
                  </div>
                ))}
              </div>
              <div
                style={{ height: `${trueHeightPx}px` }}
                className="absolute top-6 left-0 w-5 bg-white border border-[#cdd5c7] flex flex-col overflow-hidden select-none"
              >
                {Array.from({ length: Math.ceil(page.heightMm / 10) }).map((_, cm) => (
                  <div
                    key={cm}
                    style={{ height: `${10 * pxPerMm}px` }}
                    className="w-full border-t border-[#99a696] shrink-0 relative"
                  >
                    <span className="absolute top-0.5 left-0.5 font-measure text-[8px] text-[#4e5d55]">
                      {cm}
                    </span>
                  </div>
                ))}
              </div>

              <div
                ref={sheetRef}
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
                      <span className="rounded bg-[#0f1f18] text-white px-2 py-0.5 font-measure text-[10px] font-semibold whitespace-nowrap">
                        {measuredWmm.toFixed(0)} × {measuredHmm.toFixed(0)} mm
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between text-[11px] text-[#526058]">
            <span className="font-measure">
              Physical output: {page.widthMm} × {page.heightMm} mm ({mmToInches(page.widthMm)} ×{" "}
              {mmToInches(page.heightMm)} in)
            </span>
          </div>
        </TabsContent>

        {/* MODE 3: LIVE CAMERA PAPER OVERLAY (Bright Light Studio Empty State) */}
        <TabsContent value="camera" className="mt-4 space-y-3.5">
          <div className="rounded-xl border border-[#cde0ca] bg-gradient-to-br from-[#ecfdf3] via-white to-[#fff5eb] overflow-hidden relative min-h-[360px] flex flex-col items-center justify-center">
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className="w-full h-[400px] object-cover"
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div
                    style={{
                      width: `${overlayScalePct}%`,
                      aspectRatio: `${page.widthMm / page.heightMm}`,
                      opacity: overlayOpacity / 100,
                    }}
                    className="relative bg-white border-2 border-[#16a34a] overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={page.previewDataUrl}
                      alt="Camera scale overlay"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
                <div className="absolute top-3 right-3">
                  <Button size="sm" variant="destructive" onClick={stopCamera} className="gap-1.5">
                    <VideoOff className="size-3.5" />
                    Stop camera
                  </Button>
                </div>
              </>
            ) : (
              <div className="p-8 text-center max-w-md space-y-3">
                <div className="mx-auto size-12 rounded-xl bg-white border border-[#cde5d0] shadow-xs flex items-center justify-center text-[#16a34a]">
                  <CameraIcon className="size-6" />
                </div>
                <h4 className="font-display text-[#1d352a] font-bold text-base">
                  Universal Camera Paper Overlay
                </h4>
                <p className="text-xs text-[#52685d] leading-relaxed">
                  Align the green frame over a real blank sheet or photo frame on your table across iOS Safari, Android Chrome, and Desktop.
                </p>
                {cameraError && (
                  <p className="text-xs text-[#9a3412] bg-[#fff4eb] border border-[#fdba74] rounded-lg p-2.5">
                    {cameraError}
                  </p>
                )}
                <Button
                  onClick={startCamera}
                  className="bg-[#16a34a] hover:bg-[#15803d] text-white font-bold gap-2 pressable"
                >
                  <Maximize2 className="size-4" />
                  Launch camera overlay
                </Button>
              </div>
            )}
          </div>

          {cameraActive && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#fbfcf8] rounded-xl p-3.5 border border-[#dde3d7]">
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-[#3b4a42]">
                  <span>Sheet scale</span>
                  <span className="font-measure text-[#0f1f18]">{overlayScalePct}%</span>
                </div>
                <Slider
                  aria-label="Camera overlay scale"
                  min={25}
                  max={92}
                  step={1}
                  value={[overlayScalePct]}
                  onValueChange={(v) => setOverlayScalePct(Array.isArray(v) ? v[0] : v)}
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-[#3b4a42]">
                  <span>Opacity</span>
                  <span className="font-measure text-[#0f1f18]">{overlayOpacity}%</span>
                </div>
                <Slider
                  aria-label="Camera overlay opacity"
                  min={25}
                  max={100}
                  step={1}
                  value={[overlayOpacity]}
                  onValueChange={(v) => setOverlayOpacity(Array.isArray(v) ? v[0] : v)}
                />
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
