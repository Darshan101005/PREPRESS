"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  FileCheck2,
  Lock,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  PREPRESS_TOOLS,
  PrepressToolMeta,
} from "@/lib/tools-catalog";
import {
  analyzeCanvasCmyk,
  CMYK_PROFILES,
  CmykCanvasStats,
  CmykProfileId,
  CmykProofViewMode,
  renderCmykProofDataUrl,
} from "@/lib/cmyk-engine";
import {
  inspectPdfDeep,
  PdfDeepInspectionResult,
} from "@/lib/pdf-deep-inspect";
import {
  BleedMethod,
  BookSpineInput,
  calculateBookSpine,
  computeBookletSignatures,
  encodeEan13Modules,
  exportDeviceCmykOrGrayPdf,
  generateBleedAndCropMarksPdf,
  generateBookCoverTemplatePdf,
  generateBookletImposedPdf,
  generatePureKBarcodePdf,
  PAPER_CALIPER_PRESETS,
} from "@/lib/commercial-tools-engine";
import {
  generateSampleBookletPdf,
  generateSampleDpiPdf,
  generateSamplePackagingPdf,
  generateSamplePhotoLabImage,
  generateSampleRgbPosterPdf,
} from "@/lib/sample-generator";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { usePrepress } from "@/context/prepress-context";
import { GlobalDropCatcher } from "@/components/global-drop-catcher";
import { formatPlanPricing } from "@/lib/plans";

function inspectBleedSafeZone(
  canvas: HTMLCanvasElement,
  widthMm: number,
  heightMm: number,
  safeMm = 3
): { hasRisk: boolean; edges: string[] } {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || widthMm <= 0 || heightMm <= 0) return { hasRisk: false, edges: [] };
  const w = canvas.width;
  const h = canvas.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  const pxX = Math.max(2, Math.round((safeMm / widthMm) * w));
  const pxY = Math.max(2, Math.round((safeMm / heightMm) * h));

  const edgeInkRatio = (x0: number, y0: number, x1: number, y1: number) => {
    const sx = Math.max(0, Math.floor(x0));
    const sy = Math.max(0, Math.floor(y0));
    const ex = Math.min(w, Math.ceil(x1));
    const ey = Math.min(h, Math.ceil(y1));
    let total = 0;
    let dark = 0;
    let highContrast = 0;
    for (let y = sy; y < ey; y += 2) {
      for (let x = sx; x < ex; x += 2) {
        const idx = (y * w + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3];
        total++;
        if (a > 25 && (r < 235 || g < 235 || b < 235)) {
          dark++;
          if (x + 2 < ex) {
            const nIdx = (y * w + (x + 2)) * 4;
            const diff = Math.abs(r - data[nIdx]) + Math.abs(g - data[nIdx + 1]) + Math.abs(b - data[nIdx + 2]);
            if (diff > 90) highContrast++;
          }
        }
      }
    }
    return {
      inkPct: total > 0 ? (dark / total) * 100 : 0,
      textEdgeHits: highContrast,
    };
  };

  const edges: string[] = [];
  const top = edgeInkRatio(pxX, 0, w - pxX, pxY);
  const bottom = edgeInkRatio(pxX, h - pxY, w - pxX, h);
  const left = edgeInkRatio(0, pxY, pxX, h - pxY);
  const right = edgeInkRatio(w - pxX, pxY, w, h - pxY);

  if (top.textEdgeHits >= 4 || (top.inkPct > 0.6 && top.inkPct < 92)) edges.push("top");
  if (bottom.textEdgeHits >= 4 || (bottom.inkPct > 0.6 && bottom.inkPct < 92)) edges.push("bottom");
  if (left.textEdgeHits >= 4 || (left.inkPct > 0.6 && left.inkPct < 92)) edges.push("left");
  if (right.textEdgeHits >= 4 || (right.inkPct > 0.6 && right.inkPct < 92)) edges.push("right");

  return { hasRisk: edges.length > 0, edges };
}

function renderLiveBleedPreviewUrl(
  srcCanvas: HTMLCanvasElement,
  widthMm: number,
  heightMm: number,
  bleedMm: number,
  method: BleedMethod
): { dataUrl: string; bleedPctX: number; bleedPctY: number } {
  const maxW = 540;
  const scale = Math.min(1, maxW / Math.max(srcCanvas.width, srcCanvas.height, 1));
  const sw = Math.max(40, Math.round(srcCanvas.width * scale));
  const sh = Math.max(40, Math.round(srcCanvas.height * scale));
  const bleedPxX = Math.max(6, Math.round((bleedMm / Math.max(1, widthMm)) * sw));
  const bleedPxY = Math.max(6, Math.round((bleedMm / Math.max(1, heightMm)) * sh));

  const scaled = document.createElement("canvas");
  scaled.width = sw;
  scaled.height = sh;
  const sctx = scaled.getContext("2d")!;
  sctx.fillStyle = "#ffffff";
  sctx.fillRect(0, 0, sw, sh);
  sctx.drawImage(srcCanvas, 0, 0, sw, sh);

  const out = document.createElement("canvas");
  out.width = sw + bleedPxX * 2;
  out.height = sh + bleedPxY * 2;
  const octx = out.getContext("2d")!;
  octx.fillStyle = "#ffffff";
  octx.fillRect(0, 0, out.width, out.height);

  if (method === "vector-scale") {
    const sx = out.width / sw;
    const sy = out.height / sh;
    const sc = Math.max(sx, sy);
    const dw = sw * sc;
    const dh = sh * sc;
    octx.drawImage(scaled, (out.width - dw) / 2, (out.height - dh) / 2, dw, dh);
  } else {
    octx.drawImage(scaled, bleedPxX, bleedPxY);
    if (method === "mirror") {
      octx.save();
      octx.translate(bleedPxX, bleedPxY);
      octx.scale(1, -1);
      octx.drawImage(scaled, 0, 0, sw, bleedPxY, 0, 0, sw, bleedPxY);
      octx.restore();

      octx.save();
      octx.translate(bleedPxX, bleedPxY + sh + bleedPxY);
      octx.scale(1, -1);
      octx.drawImage(scaled, 0, sh - bleedPxY, sw, bleedPxY, 0, 0, sw, bleedPxY);
      octx.restore();

      octx.save();
      octx.translate(bleedPxX, 0);
      octx.scale(-1, 1);
      octx.drawImage(out, bleedPxX, 0, bleedPxX, out.height, 0, 0, bleedPxX, out.height);
      octx.restore();

      octx.save();
      octx.translate(bleedPxX + sw + bleedPxX, 0);
      octx.scale(-1, 1);
      octx.drawImage(out, sw, 0, bleedPxX, out.height, 0, 0, bleedPxX, out.height);
      octx.restore();
    } else {
      octx.drawImage(scaled, 0, 0, sw, 1, bleedPxX, 0, sw, bleedPxY);
      octx.drawImage(scaled, 0, sh - 1, sw, 1, bleedPxX, bleedPxY + sh, sw, bleedPxY);
      octx.drawImage(out, bleedPxX, 0, 1, out.height, 0, 0, bleedPxX, out.height);
      octx.drawImage(out, bleedPxX + sw - 1, 0, 1, out.height, bleedPxX + sw, 0, bleedPxX, out.height);
    }
  }

  return {
    dataUrl: out.toDataURL("image/jpeg", 0.92),
    bleedPctX: (bleedPxX / out.width) * 100,
    bleedPctY: (bleedPxY / out.height) * 100,
  };
}

function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function renderFirstPageToCanvas(file: File): Promise<{
  canvas: HTMLCanvasElement;
  pageCount: number;
  widthMm: number;
  heightMm: number;
  naturalWidth?: number;
  naturalHeight?: number;
  pdfDeep?: PdfDeepInspectionResult;
}> {
  const isPdf =
    file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";

  if (isPdf) {
    const pdfjs = await import("pdfjs-dist");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.js`;

    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let pdf;
    try {
      pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    } catch {
      const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs");
      (globalThis as unknown as { pdfjsWorker?: unknown }).pdfjsWorker = workerMod;
      pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    }

    const pg = await pdf.getPage(1);
    const vp1 = pg.getViewport({ scale: 1 });
    const renderScale = Math.min(2.0, 1200 / Math.max(vp1.width, vp1.height, 1));
    const vp = pg.getViewport({ scale: renderScale });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

    let pdfDeep: PdfDeepInspectionResult | undefined;
    try {
      pdfDeep = await inspectPdfDeep(
        buffer,
        pdf as unknown as Parameters<typeof inspectPdfDeep>[1],
        pdfjs.OPS as unknown as Record<string, number>
      );
    } catch {
      pdfDeep = undefined;
    }

    return {
      canvas,
      pageCount: pdf.numPages,
      widthMm: Number(((vp1.width / 72) * 25.4).toFixed(1)),
      heightMm: Number(((vp1.height / 72) * 25.4).toFixed(1)),
      pdfDeep,
    };
  }

  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode image file."));
    el.src = url;
  });
  URL.revokeObjectURL(url);

  const scale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  return {
    canvas,
    pageCount: 1,
    widthMm: Number(((img.naturalWidth / 300) * 25.4).toFixed(1)),
    heightMm: Number(((img.naturalHeight / 300) * 25.4).toFixed(1)),
    naturalWidth: img.naturalWidth,
    naturalHeight: img.naturalHeight,
  };
}

interface LoadedToolAsset {
  file: File;
  canvas: HTMLCanvasElement;
  originalUrl: string;
  pageCount: number;
  widthMm: number;
  heightMm: number;
  naturalWidth?: number;
  naturalHeight?: number;
  pdfDeep?: PdfDeepInspectionResult;
}

export function ToolRunner({ tool }: { tool: PrepressToolMeta }) {
  const { consumeToolQuota, usage, siteSettings, settingsLoaded } = usePrepress();
  const toolCfg = siteSettings.tools[tool.slug];
  const isHiddenByAdmin = settingsLoaded && toolCfg && !toolCfg.visible;
  const isLocked = Boolean(toolCfg?.proOnly) && usage.planTier === "free";
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [asset, setAsset] = useState<LoadedToolAsset | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [showSamples, setShowSamples] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [cmykProfileId, setCmykProfileId] = useState<CmykProfileId>("fogra39");
  const [cmykViewMode, setCmykViewMode] = useState<CmykProofViewMode>(
    tool.slug === "ink-coverage" ? "tac-heatmap" : "soft-proof"
  );
  const [preservePureK, setPreservePureK] = useState(true);
  const [exportDpi, setExportDpi] = useState(300);

  const [bleedMm, setBleedMm] = useState(3);
  const [bleedMethod, setBleedMethod] = useState<BleedMethod>("mirror");
  const [includeRegMarks, setIncludeRegMarks] = useState(true);

  const [bookletSheetPreset, setBookletSheetPreset] = useState<"a4" | "a3" | "letter">("a4");
  const [bookletCaliper, setBookletCaliper] = useState(0.105);
  const [bookletCreep, setBookletCreep] = useState(true);
  const [bookletFoldTicks, setBookletFoldTicks] = useState(true);

  const [barcodeDigits, setBarcodeDigits] = useState("890123456789");
  const [barcodeMag, setBarcodeMag] = useState(100);

  const [spineInput, setSpineInput] = useState<BookSpineInput>({
    bindingType: "paperback",
    pageCount: 160,
    trimWidthMm: 148,
    trimHeightMm: 210,
    caliperMmPerSheet: 0.105,
    bleedMm: 3,
    boardThicknessMm: 2.5,
    boardOverhangMm: 3,
    hingeGrooveMm: 8,
    wrapTurnInMm: 15,
    coverAllowanceMm: 0.6,
  });

  useEffect(() => {
    setAsset(null);
    setShowSamples(false);
    setStatusMsg(null);
    setErrorMsg(null);
    setCmykViewMode(tool.slug === "ink-coverage" ? "tac-heatmap" : "soft-proof");
  }, [tool.slug]);

  const hasFileInput = tool.slug !== "spine-calculator";

  const acceptFilter = useMemo(() => {
    if (
      tool.slug === "bleed-crop-marks" ||
      tool.slug === "booklet-imposition" ||
      tool.slug === "packaging-dieline"
    ) {
      return ".pdf,application/pdf";
    }
    return ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";
  }, [tool.slug]);

  const isPdfOnlyTool =
    tool.slug === "bleed-crop-marks" ||
    tool.slug === "booklet-imposition" ||
    tool.slug === "packaging-dieline";

  const handleLoadFile = async (file: File, isSample = false) => {
    const lower = file.name.toLowerCase();
    const isPdf = lower.endsWith(".pdf") || file.type === "application/pdf";
    const isDocx =
      lower.endsWith(".docx") ||
      lower.endsWith(".doc") ||
      file.type ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    const isImage =
      file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|bmp)$/i.test(lower);

    if (isDocx) {
      setErrorMsg(
        `Word (.docx) files are not supported in ${tool.shortTitle}. Accepted formats: ${tool.inputs}. Open Studio to inspect Word (.docx) files.`
      );
      return;
    }
    if (isPdfOnlyTool && !isPdf) {
      setErrorMsg(`${tool.shortTitle} accepts PDF (.pdf) files only.`);
      return;
    }
    if (!isPdf && !isImage) {
      setErrorMsg(`Unsupported file type. Accepted formats: ${tool.inputs}.`);
      return;
    }

    if (isLocked && !isSample) {
      const proLabel = formatPlanPricing("pro", usage.pricingCurrency, false).displayPrice;
      const bizLabel = formatPlanPricing("business", usage.pricingCurrency, false).displayPrice;
      setErrorMsg(`Upgrade to Pro (${proLabel}/mo) or Business (${bizLabel}/mo) to unlock this commercial prepress tool.`);
      return;
    }

    if (!isSample) {
      const check = await consumeToolQuota(tool.slug, isPdf ? "pdf" : "image");
      if (!check.allowed) return;
    }

    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const parsed = await renderFirstPageToCanvas(file);
      setAsset({
        file,
        canvas: parsed.canvas,
        originalUrl: parsed.canvas.toDataURL("image/jpeg", 0.92),
        pageCount: parsed.pageCount,
        widthMm: parsed.widthMm,
        heightMm: parsed.heightMm,
        naturalWidth: parsed.naturalWidth,
        naturalHeight: parsed.naturalHeight,
        pdfDeep: parsed.pdfDeep,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : `Could not read this file. Accepted formats: ${tool.inputs}.`
      );
    } finally {
      setLoading(false);
    }
  };

  const cmykStats: CmykCanvasStats | null = useMemo(() => {
    if (!asset) return null;
    if (
      tool.slug !== "rgb-to-cmyk" &&
      tool.slug !== "ink-coverage" &&
      tool.slug !== "grayscale-k-black"
    ) {
      return null;
    }
    return analyzeCanvasCmyk(asset.canvas, cmykProfileId, preservePureK);
  }, [asset, cmykProfileId, preservePureK, tool.slug]);

  const bleedSafeZone = useMemo(() => {
    if (!asset || tool.slug !== "bleed-crop-marks") return null;
    return inspectBleedSafeZone(asset.canvas, asset.widthMm, asset.heightMm, 3);
  }, [asset, tool.slug]);

  const liveBleedPreview = useMemo(() => {
    if (!asset || tool.slug !== "bleed-crop-marks") return null;
    return renderLiveBleedPreviewUrl(
      asset.canvas,
      asset.widthMm,
      asset.heightMm,
      bleedMm,
      bleedMethod
    );
  }, [asset, bleedMethod, bleedMm, tool.slug]);

  const processedPreviewUrl = useMemo(() => {
    if (!asset) return null;
    if (tool.slug === "grayscale-k-black") {
      return renderCmykProofDataUrl(asset.canvas, cmykProfileId, "plate-k", preservePureK);
    }
    if (tool.slug === "rgb-to-cmyk" || tool.slug === "ink-coverage") {
      return renderCmykProofDataUrl(asset.canvas, cmykProfileId, cmykViewMode, preservePureK);
    }
    return asset.originalUrl;
  }, [asset, cmykProfileId, cmykViewMode, preservePureK, tool.slug]);

  const spineResult = useMemo(() => calculateBookSpine(spineInput), [spineInput]);
  const eanEncoded = useMemo(() => encodeEan13Modules(barcodeDigits), [barcodeDigits]);
  const bookletSig = useMemo(
    () =>
      asset ? computeBookletSignatures(asset.pageCount, bookletCaliper) : null,
    [asset, bookletCaliper]
  );

  const handleExportCmykOrGray = async (mode: "cmyk" | "gray") => {
    if (!asset) return;
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await exportDeviceCmykOrGrayPdf(asset.file, {
        mode,
        profileId: cmykProfileId,
        dpi: exportDpi,
        preservePureK,
      });
      const base = asset.file.name.replace(/\.[^.]+$/, "");
      const suffix = mode === "cmyk" ? `CMYK_${cmykProfileId.toUpperCase()}` : "PureK_DeviceGray";
      triggerBlobDownload(res.blob, `${base}_${suffix}.pdf`);
      setStatusMsg(
        `Exported ${res.pageCount}-page genuine ${
          mode === "cmyk" ? "DeviceCMYK" : "DeviceGray (1-channel K)"
        } PDF at ${exportDpi} DPI.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleExportBleed = async () => {
    if (!asset) return;
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await generateBleedAndCropMarksPdf(asset.file, {
        bleedMm,
        method: bleedMethod,
        includeRegistrationMarks: includeRegMarks,
      });
      const base = asset.file.name.replace(/\.[^.]+$/, "");
      triggerBlobDownload(res.blob, `${base}_${bleedMm}mm_Bleed_CropMarks.pdf`);
      setStatusMsg(res.summary.join(" "));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Bleed export failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleExportBooklet = async () => {
    if (!asset) return;
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const dims =
        bookletSheetPreset === "a3"
          ? { w: 420, h: 297 }
          : bookletSheetPreset === "letter"
            ? { w: 279.4, h: 215.9 }
            : { w: 297, h: 210 };
      const res = await generateBookletImposedPdf(asset.file, {
        sheetWidthMm: dims.w,
        sheetHeightMm: dims.h,
        caliperMm: bookletCaliper,
        enableCreepCompensation: bookletCreep,
        addFoldTicks: bookletFoldTicks,
      });
      const base = asset.file.name.replace(/\.[^.]+$/, "");
      triggerBlobDownload(res.blob, `${base}_Booklet_Imposed_${bookletSheetPreset.toUpperCase()}.pdf`);
      setStatusMsg(
        `Exported ${res.sheetCount} duplex saddle-stitch sheet(s) (${res.blanksAdded} blank padding page(s) added) in pure vector.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Booklet imposition failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadSpineTemplate = async () => {
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const blob = await generateBookCoverTemplatePdf(spineInput, spineResult);
      triggerBlobDownload(
        blob,
        `Prepress_CoverTemplate_${spineInput.bindingType}_${spineInput.pageCount}p_${spineResult.spineWidthMm}mm.pdf`
      );
      setStatusMsg(
        `Downloaded 1:1 CMYK vector cover template (${spineResult.fullCoverWidthMm} × ${spineResult.fullCoverHeightMm} mm, Spine ${spineResult.spineWidthMm} mm).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Template generation failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadBarcodePdf = async () => {
    setExporting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const res = await generatePureKBarcodePdf(barcodeDigits, barcodeMag);
      triggerBlobDownload(res.blob, `EAN13_${res.code13}_100K_${barcodeMag}pct.pdf`);
      setStatusMsg(
        `Downloaded 100% K-black vector EAN-13 (${res.code13}) measuring ${res.widthMm} × ${res.heightMm} mm with GS1 quiet zones.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Barcode export failed.");
    } finally {
      setExporting(false);
    }
  };

  const handleLoadSample = async () => {
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      let sampleFile: File;
      if (tool.slug === "packaging-dieline") {
        sampleFile = await generateSamplePackagingPdf();
      } else if (tool.slug === "dpi-checker") {
        sampleFile = await generateSampleDpiPdf();
      } else if (tool.slug === "booklet-imposition" || tool.slug === "bleed-crop-marks") {
        sampleFile = await generateSampleBookletPdf();
      } else {
        sampleFile = await generateSampleRgbPosterPdf();
      }
      await handleLoadFile(sampleFile, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate sample.");
      setLoading(false);
    }
  };

  const handleLoadPhotoSample = async () => {
    setLoading(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const photo = await generateSamplePhotoLabImage();
      await handleLoadFile(photo, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not generate photo sample.");
      setLoading(false);
    }
  };

  const renderDropzone = (label: string) => (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        const f = e.dataTransfer.files?.[0];
        if (f) void handleLoadFile(f);
      }}
      className="rounded-2xl bg-white border-2 border-dashed border-[#c7dcc3] hover:border-[#ea580c] p-8 sm:p-10 text-center space-y-4 transition-colors"
    >
      <div className="mx-auto size-12 rounded-2xl bg-[#f7faf5] border border-[#dce7d8] flex items-center justify-center text-[#ea580c]">
        <Upload className="size-6" />
      </div>
      <div className="space-y-1">
        <h2 className="font-display text-lg font-extrabold text-[#1d352a]">{label}</h2>
        <p className="text-xs text-[#52685d]">
          Accepts {tool.inputs} · Click or drag &amp; drop anywhere on the page. Zero server uploads.
        </p>
      </div>
      <label
        htmlFor="tool-file-input"
        aria-disabled={loading}
        className={`inline-flex items-center justify-center h-10 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-sm px-6 gap-2 pressable cursor-pointer transition-colors ${
          loading ? "opacity-60 pointer-events-none" : ""
        }`}
      >
        <Upload className="size-4" />
        <span>{loading ? "Inspecting locally..." : "Choose file"}</span>
      </label>
    </div>
  );

  const dpiTestMatrix = useMemo(() => {
    if (!asset || !asset.naturalWidth || !asset.naturalHeight) return [];
    const targets = [
      { name: "4 × 6 in Photo", wMm: 101.6, hMm: 152.4, req: 300 },
      { name: "5 × 7 in Photo", wMm: 127, hMm: 177.8, req: 300 },
      { name: "8 × 10 in Portrait", wMm: 203.2, hMm: 254, req: 300 },
      { name: "ISO A4 Flyer", wMm: 210, hMm: 297, req: 300 },
      { name: "ISO A3 Poster", wMm: 297, hMm: 420, req: 240 },
      { name: "12 × 18 in Poster", wMm: 304.8, hMm: 457.2, req: 200 },
      { name: "24 × 36 in Banner", wMm: 609.6, hMm: 914.4, req: 150 },
    ];
    const imgMax = Math.max(asset.naturalWidth, asset.naturalHeight);
    const imgMin = Math.min(asset.naturalWidth, asset.naturalHeight);
    return targets.map((t) => {
      const longIn = Math.max(t.wMm, t.hMm) / 25.4;
      const shortIn = Math.min(t.wMm, t.hMm) / 25.4;
      const effDpi = Math.round(Math.min(imgMax / longIn, imgMin / shortIn));
      const status =
        effDpi >= t.req ? "pass" : effDpi >= Math.round(t.req * 0.65) ? "warn" : "fail";
      return { ...t, effDpi, status };
    });
  }, [asset]);

  if (isHiddenByAdmin) {
    return (
      <div className="max-w-[900px] w-full mx-auto px-5 sm:px-8 py-16">
        <div className="rounded-3xl bg-white border border-[#dce7d8] p-10 text-center space-y-4 shadow-2xs">
          <div className="mx-auto size-12 rounded-2xl bg-[#fff5eb] border border-[#fdba74] flex items-center justify-center">
            <Lock className="size-6 text-[#ea580c]" />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-[#1d352a]">
            {tool.shortTitle} is temporarily unavailable
          </h1>
          <p className="text-sm text-[#52685d] max-w-md mx-auto">
            This tool is currently paused by the Prepress administrator. Explore other active prepress tools or open Studio.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/tools"
              className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-sm px-6 py-2.5"
            >
              Browse Active Tools
            </Link>
            <Link
              href="/studio"
              className="rounded-full border border-[#cde0ca] bg-white text-[#1d352a] font-bold text-sm px-6 py-2.5"
            >
              Open Studio
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] w-full mx-auto px-5 sm:px-8 py-8 sm:py-10 space-y-6">
      {hasFileInput && (
        <GlobalDropCatcher
          onDropFile={(f) => void handleLoadFile(f)}
          title={`Drop your file into ${tool.shortTitle}`}
          subtitle={`Accepts ${tool.inputs}`}
          disabled={loading}
        />
      )}
      <input
        id="tool-file-input"
        name="tool-file"
        ref={fileInputRef}
        type="file"
        accept={acceptFilter}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleLoadFile(f);
          e.target.value = "";
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/tools"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#52685d] hover:text-[#16a34a] transition-colors"
          >
            <ArrowLeft className="size-4" />
            <span>All Tools</span>
          </Link>
          <span className="h-4 w-px bg-[#cde0ca]" aria-hidden="true" />
          <span className="text-xs font-bold text-[#16a34a] bg-[#ecfdf3] border border-[#bbf7d0] px-2.5 py-0.5 rounded-full">
            {tool.category}
          </span>
          <span className="font-measure text-xs text-[#52685d]">{tool.badge}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {hasFileInput && (
            <label className="inline-flex items-center gap-2 rounded-full bg-white border border-[#dce7d8] px-3 py-1.5 text-xs font-semibold text-[#3d5448] cursor-pointer select-none">
              <span>Test samples</span>
              <Switch
                size="sm"
                checked={showSamples}
                onCheckedChange={setShowSamples}
              />
            </label>
          )}
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#15803d]">
            <Lock className="size-3.5" />
            <span>100% browser-local</span>
          </span>
          <Link
            href="/studio"
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#cde0ca] hover:border-[#ea580c] hover:text-[#ea580c] px-3.5 py-1.5 text-xs font-bold text-[#1d352a] transition-colors"
          >
            <span>Full Studio</span>
            <ArrowRight className="size-3.5" />
          </Link>
        </div>
      </div>

      {hasFileInput && showSamples && (
        <div className="rounded-2xl bg-[#f7faf5] border border-[#cde0ca] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#3d5448]">
            Load a built-in browser-generated sample to test this tool without uploading your own file:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => void handleLoadSample()}
              className="rounded-full border-[#cde0ca] bg-white hover:bg-[#ecfdf3] text-[#15803d] font-bold text-xs px-4"
            >
              Load PDF Sample
            </Button>
            {(tool.slug === "dpi-checker" || tool.slug === "rgb-to-cmyk") && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => void handleLoadPhotoSample()}
                className="rounded-full border-[#fdba74] bg-[#fff5eb] hover:bg-[#ffedd5] text-[#9a3412] font-bold text-xs px-4"
              >
                Load Photo Sample
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {PREPRESS_TOOLS.filter((t) => siteSettings.tools[t.slug]?.visible !== false).map((t) => {
          const active = t.slug === tool.slug;
          return (
            <Link
              key={t.slug}
              href={`/tools/${t.slug}`}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                active
                  ? "bg-[#ea580c] text-white shadow-xs"
                  : "bg-white border border-[#dce7d8] text-[#3d5448] hover:border-[#16a34a] hover:text-[#16a34a]"
              }`}
            >
              {t.shortTitle}
            </Link>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1d352a]">
            {tool.title}
          </h1>
          {isLocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#fff5eb] border border-[#fdba74] px-3 py-1 text-xs font-bold text-[#9a3412]">
              <Lock className="size-3.5" />
              Pro &amp; Business Feature
            </span>
          )}
        </div>
        <p className="text-sm text-[#52685d] max-w-3xl leading-relaxed">{tool.description}</p>
      </div>

      {isLocked && (
        <div className="rounded-2xl bg-white border-2 border-[#fdba74] p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#ea580c]">
              <Lock className="size-3.5" />
              Upgrade Required
            </div>
            <h2 className="font-display text-xl font-extrabold text-[#1d352a]">
              Unlock {tool.shortTitle} with Pro or Business
            </h2>
            <p className="text-sm text-[#52685d] max-w-xl leading-relaxed">
              Starter includes 3 daily Studio checks, DPI Checker, and Book Spine Calculator. Upgrade to Pro ({formatPlanPricing("pro", usage.pricingCurrency, false).displayPrice}/month, 500 checks) or Business ({formatPlanPricing("business", usage.pricingCurrency, false).displayPrice}/month, 1,000 checks) for ad-free access to all 8 commercial tools and +5 Green Coins per check.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/pricing"
              className="inline-flex items-center justify-center h-10 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-bold px-6 shadow-xs"
            >
              Upgrade Plan
            </Link>
            <Link
              href="/tools"
              className="inline-flex items-center justify-center h-10 rounded-full border border-[#cde0ca] bg-white hover:bg-[#f7faf5] text-[#1d352a] text-sm font-bold px-5"
            >
              Back to Tools
            </Link>
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-4 py-3 text-xs text-[#991b1b] flex items-center gap-2">
          <AlertTriangle className="size-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] px-4 py-3 text-xs text-[#166534] flex items-center gap-2">
          <CheckCircle2 className="size-4 text-[#16a34a] shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {(tool.slug === "rgb-to-cmyk" || tool.slug === "ink-coverage") && (
        <div className="space-y-5">
          {!asset ? (
            renderDropzone(
              tool.slug === "rgb-to-cmyk"
                ? "Drop a PDF or image to soft-proof and convert RGB to CMYK"
                : "Drop a PDF or image to measure C/M/Y/K ink coverage & TAC"
            )
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">
              <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#edf3eb]">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1d352a] truncate">
                    <FileCheck2 className="size-4 text-[#16a34a] shrink-0" />
                    <span className="truncate">{asset.file.name}</span>
                  </span>
                  <label
                    htmlFor="tool-file-input"
                    className="text-xs font-bold text-[#ea580c] hover:underline shrink-0 cursor-pointer"
                  >
                    Replace
                  </label>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-[#3d5448] block">
                    Press CMYK Profile
                  </label>
                  <select
                    aria-label="Press CMYK Profile"
                    value={cmykProfileId}
                    onChange={(e) => setCmykProfileId(e.target.value as CmykProfileId)}
                    className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 text-xs font-semibold text-[#1d352a]"
                  >
                    {CMYK_PROFILES.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name} ({pr.maxTacPercent}% TAC)
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="font-semibold text-[#1d352a]">
                    Preserve Pure 100% K Black Text
                  </span>
                  <Switch
                    size="sm"
                    checked={preservePureK}
                    onCheckedChange={setPreservePureK}
                  />
                </label>

                {cmykStats && (
                  <div className="space-y-2.5 pt-2 border-t border-[#edf3eb]">
                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      <div className="rounded-lg bg-[#f0f9ff] border border-[#bae6fd] p-2">
                        <div className="text-[10px] font-bold text-[#0369a1]">C</div>
                        <div className="font-measure text-xs font-bold text-[#0c4a6e]">
                          {cmykStats.avgCyanPercent}%
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#fdf2f8] border border-[#fbcfe8] p-2">
                        <div className="text-[10px] font-bold text-[#be185d]">M</div>
                        <div className="font-measure text-xs font-bold text-[#831843]">
                          {cmykStats.avgMagentaPercent}%
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#fefce8] border border-[#fef08a] p-2">
                        <div className="text-[10px] font-bold text-[#a16207]">Y</div>
                        <div className="font-measure text-xs font-bold text-[#713f12]">
                          {cmykStats.avgYellowPercent}%
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#f8fafc] border border-[#cbd5e1] p-2">
                        <div className="text-[10px] font-bold text-[#334155]">K</div>
                        <div className="font-measure text-xs font-bold text-[#0f172a]">
                          {cmykStats.avgBlackPercent}%
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#52685d]">Peak TAC</span>
                        <span
                          className={`font-measure font-bold ${
                            cmykStats.peakTacPercent > cmykStats.maxTacLimit
                              ? "text-[#dc2626]"
                              : "text-[#15803d]"
                          }`}
                        >
                          {cmykStats.peakTacPercent}% (Limit {cmykStats.maxTacLimit}%)
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#52685d]">Over-TAC Area</span>
                        <span className="font-measure font-bold text-[#1d352a]">
                          {cmykStats.overTacAreaPercent}%
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#52685d]">Out-of-Gamut RGB</span>
                        <span className="font-measure font-bold text-[#ea580c]">
                          {cmykStats.outOfGamutAreaPercent}%
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {tool.slug === "rgb-to-cmyk" ? (
                  <div className="space-y-2 pt-2 border-t border-[#edf3eb]">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#3d5448]">Raster Export Resolution</span>
                      <span className="font-measure font-bold text-[#1d352a]">{exportDpi} DPI</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[150, 300, 600].map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setExportDpi(d)}
                          className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            exportDpi === d
                              ? "bg-[#16a34a] text-white"
                              : "bg-[#f3f7f1] text-[#3d5448] hover:bg-[#e7f1e4]"
                          }`}
                        >
                          {d} DPI
                        </button>
                      ))}
                    </div>

                    <Button
                      disabled={exporting}
                      onClick={() => void handleExportCmykOrGray("cmyk")}
                      className="w-full rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 pressable mt-2"
                    >
                      <Download className="size-4" />
                      <span>
                        {exporting
                          ? "Converting to CMYK..."
                          : `Export Flattened CMYK PDF (${exportDpi} DPI)`}
                      </span>
                    </Button>
                    <p className="text-[10px] text-[#52685d] leading-relaxed">
                      Exports flattened 4-channel DeviceCMYK raster pages at {exportDpi} DPI (vector text is rasterized for color accuracy).
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-2 border-t border-[#edf3eb]">
                    {cmykStats && (
                      <div className="space-y-1">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span className="text-[#3d5448]">TAC Load vs Press Limit</span>
                          <span
                            className={`font-measure font-bold ${
                              cmykStats.peakTacPercent > cmykStats.maxTacLimit
                                ? "text-[#dc2626]"
                                : "text-[#15803d]"
                            }`}
                          >
                            {Math.round((cmykStats.peakTacPercent / Math.max(1, cmykStats.maxTacLimit)) * 100)}% of limit
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#edf3eb] overflow-hidden">
                          <div
                            style={{
                              width: `${Math.min(100, (cmykStats.peakTacPercent / 400) * 100)}%`,
                            }}
                            className={`h-full rounded-full transition-all ${
                              cmykStats.peakTacPercent > cmykStats.maxTacLimit
                                ? "bg-[#dc2626]"
                                : "bg-[#16a34a]"
                            }`}
                          />
                        </div>
                      </div>
                    )}
                    <Link
                      href="/tools/rgb-to-cmyk"
                      className="inline-flex items-center justify-center w-full h-9 rounded-full border border-[#cde0ca] bg-[#f7faf5] hover:border-[#ea580c] hover:text-[#ea580c] text-xs font-bold text-[#1d352a] gap-1.5 transition-colors"
                    >
                      <span>Convert RGB to CMYK PDF</span>
                      <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs">
                <div className="px-4 py-3 border-b border-[#e4eee0] bg-[#fafcf8] flex flex-wrap items-center gap-1.5 text-xs">
                  {(
                    [
                      ["original", "Original RGB"],
                      ["soft-proof", "CMYK Soft-Proof"],
                      ["gamut-mask", "Out-of-Gamut"],
                      ["tac-heatmap", "TAC Heatmap"],
                      ["plate-c", "Cyan"],
                      ["plate-m", "Magenta"],
                      ["plate-y", "Yellow"],
                      ["plate-k", "Black (K)"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCmykViewMode(id)}
                      className={`px-3 py-1 rounded-full font-bold transition-colors cursor-pointer ${
                        cmykViewMode === id
                          ? "bg-[#ea580c] text-white"
                          : "bg-white border border-[#dce7d8] text-[#3d5448] hover:border-[#ea580c]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="drafting-mat p-5 flex items-center justify-center min-h-[460px]">
                  {processedPreviewUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={processedPreviewUrl}
                      alt="CMYK proof preview"
                      className="max-h-[560px] max-w-full rounded bg-white sheet-elevated object-contain"
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tool.slug === "grayscale-k-black" && (
        <div className="space-y-5">
          {!asset ? (
            renderDropzone("Drop a PDF or image to convert into genuine 1-channel Pure K-Black PDF")
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">
              <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#edf3eb]">
                  <span className="text-xs font-bold text-[#1d352a] truncate">
                    {asset.file.name} ({asset.pageCount}p)
                  </span>
                  <label
                    htmlFor="tool-file-input"
                    className="text-xs font-bold text-[#ea580c] hover:underline shrink-0 cursor-pointer"
                  >
                    Replace
                  </label>
                </div>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="font-semibold text-[#1d352a]">Snap dark text to 100% K Black</span>
                  <Switch
                    size="sm"
                    checked={preservePureK}
                    onCheckedChange={setPreservePureK}
                  />
                </label>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-[#3d5448]">Output Resolution</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[150, 300, 600].map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setExportDpi(d)}
                        className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          exportDpi === d
                            ? "bg-[#16a34a] text-white"
                            : "bg-[#f3f7f1] text-[#3d5448]"
                        }`}
                      >
                        {d} DPI
                      </button>
                    ))}
                  </div>
                </div>

                <Button
                  disabled={exporting}
                  onClick={() => void handleExportCmykOrGray("gray")}
                  className="w-full rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 pressable"
                >
                  <Download className="size-4" />
                  <span>{exporting ? "Converting..." : "Export 1-Channel DeviceGray PDF"}</span>
                </Button>
              </div>

              <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs">
                <div className="px-4 py-3 border-b border-[#e4eee0] bg-[#fafcf8] text-xs font-bold text-[#1d352a]">
                  Pure K-Channel Preview (Zero Cyan / Magenta / Yellow)
                </div>
                <div className="drafting-mat p-5 flex items-center justify-center min-h-[440px]">
                  {processedPreviewUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={processedPreviewUrl}
                      alt="Pure K-black preview"
                      className="max-h-[540px] max-w-full rounded bg-white sheet-elevated object-contain"
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tool.slug === "dpi-checker" && (
        <div className="space-y-5">
          {!asset ? (
            renderDropzone("Drop a PDF (embedded image PPI check) or a Photo (print size DPI matrix)")
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-5 items-start">
              <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-extrabold text-[#1d352a]">
                      {asset.file.name}
                    </h2>
                    <p className="font-measure text-xs text-[#52685d]">
                      {asset.naturalWidth
                        ? `Native Pixels: ${asset.naturalWidth} × ${asset.naturalHeight} px`
                        : `${asset.pageCount} page(s) · ${asset.widthMm} × ${asset.heightMm} mm`}
                    </p>
                  </div>
                  <label
                    htmlFor="tool-file-input"
                    className="inline-flex items-center justify-center h-8 rounded-full border border-[#d6e4d3] bg-white hover:border-[#ea580c] hover:text-[#ea580c] px-3.5 text-xs font-bold text-[#1d352a] cursor-pointer transition-colors"
                  >
                    Check another file
                  </label>
                </div>

                {asset.pdfDeep ? (
                  asset.pdfDeep.placedImages.length === 0 ? (
                    <div className="rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] p-4 text-xs text-[#166534] font-semibold">
                      Pure vector PDF — zero raster images found. Text and shapes print infinitely sharp at any DPI.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#e2ece0] text-[#52685d]">
                            <th className="py-2 pr-3">Page</th>
                            <th className="py-2 pr-3">Pixels</th>
                            <th className="py-2 pr-3">Printed Size</th>
                            <th className="py-2 pr-3">Effective PPI</th>
                            <th className="py-2">Verdict</th>
                          </tr>
                        </thead>
                        <tbody>
                          {asset.pdfDeep.placedImages.map((img, i) => {
                            const pass = img.effectiveDpi >= 300;
                            const warn = img.effectiveDpi >= 150 && img.effectiveDpi < 300;
                            return (
                              <tr key={i} className="border-b border-[#f0f5ee]">
                                <td className="py-2 pr-3 font-measure font-bold">p.{img.pageNumber}</td>
                                <td className="py-2 pr-3 font-measure">
                                  {img.pixelWidth} × {img.pixelHeight}
                                </td>
                                <td className="py-2 pr-3 font-measure">
                                  {img.printedWidthMm} × {img.printedHeightMm} mm
                                </td>
                                <td className="py-2 pr-3 font-measure font-bold">
                                  {img.effectiveDpi} PPI
                                  {img.isDistorted && (
                                    <span className="ml-1 text-[10px] text-[#c2410c]">(Stretched)</span>
                                  )}
                                </td>
                                <td className="py-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      pass
                                        ? "bg-[#ecfdf3] text-[#15803d]"
                                        : warn
                                          ? "bg-[#fff5eb] text-[#9a3412]"
                                          : "bg-[#fef2f2] text-[#991b1b]"
                                    }`}
                                  >
                                    {pass ? "300+ Print Safe" : warn ? "Borderline" : "Low Res Fail"}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#e2ece0] text-[#52685d]">
                          <th className="py-2 pr-3">Target Print Size</th>
                          <th className="py-2 pr-3">Required</th>
                          <th className="py-2 pr-3">Your Effective DPI</th>
                          <th className="py-2">Print Verdict</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dpiTestMatrix.map((row) => (
                          <tr key={row.name} className="border-b border-[#f0f5ee]">
                            <td className="py-2.5 pr-3 font-semibold text-[#1d352a]">{row.name}</td>
                            <td className="py-2.5 pr-3 font-measure text-[#52685d]">≥ {row.req} DPI</td>
                            <td className="py-2.5 pr-3 font-measure font-bold text-[#1d352a]">
                              {row.effDpi} DPI
                            </td>
                            <td className="py-2.5">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                  row.status === "pass"
                                    ? "bg-[#ecfdf3] text-[#15803d]"
                                    : row.status === "warn"
                                      ? "bg-[#fff5eb] text-[#9a3412]"
                                      : "bg-[#fef2f2] text-[#991b1b]"
                                }`}
                              >
                                {row.status === "pass"
                                  ? "Sharp Print"
                                  : row.status === "warn"
                                    ? "Acceptable"
                                    : "Too Soft / Pixelated"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white border border-[#dce7d8] p-4 shadow-2xs">
                <div className="drafting-mat rounded-xl p-4 flex items-center justify-center min-h-[340px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset.originalUrl}
                    alt="Uploaded file preview"
                    className="max-h-[380px] max-w-full rounded bg-white sheet-elevated object-contain"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tool.slug === "bleed-crop-marks" && (
        <div className="space-y-5">
          {!asset ? (
            renderDropzone("Drop any PDF to add Mirror-Bleed, TrimBox/BleedBox, and press crop marks")
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
              <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#edf3eb]">
                  <span className="text-xs font-bold text-[#1d352a] truncate">
                    {asset.file.name} ({asset.pageCount}p)
                  </span>
                  <label
                    htmlFor="tool-file-input"
                    className="text-xs font-bold text-[#ea580c] hover:underline shrink-0 cursor-pointer"
                  >
                    Replace
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#3d5448]">Bleed Width</div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[2, 3, 5, 10].map((mm) => (
                      <button
                        key={mm}
                        type="button"
                        onClick={() => setBleedMm(mm)}
                        className={`py-1.5 rounded-lg text-xs font-measure font-bold cursor-pointer ${
                          bleedMm === mm
                            ? "bg-[#ea580c] text-white"
                            : "bg-[#f3f7f1] text-[#3d5448]"
                        }`}
                      >
                        {mm} mm
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#3d5448]">Bleed Generation Method</div>
                  {(
                    [
                      ["mirror", "Mirror-Bleed (Best for photos & artwork)"],
                      ["edge-stretch", "Edge-Stretch (Best for solid backgrounds)"],
                      ["vector-scale", "Uniform Vector Scale (100% vector)"],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setBleedMethod(id)}
                      className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        bleedMethod === id
                          ? "bg-[#fff7ed] border-[#ea580c] text-[#9a3412]"
                          : "bg-white border-[#dce7d8] text-[#3d5448] hover:border-[#16a34a]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="font-semibold text-[#1d352a]">Include Registration Targets</span>
                  <Switch
                    size="sm"
                    checked={includeRegMarks}
                    onCheckedChange={setIncludeRegMarks}
                  />
                </label>

                <Button
                  disabled={exporting}
                  onClick={() => void handleExportBleed()}
                  className="w-full rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 pressable"
                >
                  <Sparkles className="size-4" />
                  <span>{exporting ? "Building Press PDF..." : `Add ${bleedMm} mm Bleed & Download PDF`}</span>
                </Button>
              </div>

              <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 shadow-2xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-[#1d352a]">
                    Output Box Geometry: Trim {asset.widthMm} × {asset.heightMm} mm + {bleedMm} mm Bleed ({bleedMethod})
                  </span>
                  <span className="font-measure text-[#15803d] font-bold">
                    BleedBox {(asset.widthMm + bleedMm * 2).toFixed(1)} ×{" "}
                    {(asset.heightMm + bleedMm * 2).toFixed(1)} mm
                  </span>
                </div>

                {bleedSafeZone?.hasRisk && (
                  <div className="rounded-xl bg-[#fef2f2] border border-[#fca5a5] px-3.5 py-2.5 text-xs text-[#991b1b] flex items-start gap-2">
                    <AlertTriangle className="size-4 text-[#dc2626] shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">
                        Text or artwork inside 3 mm safe zone ({bleedSafeZone.edges.join(", ")} edge)
                      </span>
                      <p className="text-[11px] opacity-90 mt-0.5">
                        Content sits within 3 mm of the guillotine trim line and risks being clipped during cutting. Keep text and logos at least 3–5 mm inside the green trim line.
                      </p>
                    </div>
                  </div>
                )}

                <div className="drafting-mat rounded-xl p-6 flex items-center justify-center min-h-[420px]">
                  <div className="relative inline-block border-2 border-dashed border-[#ea580c] bg-white shadow-md">
                    <span className="absolute -top-3 left-3 z-20 bg-[#ea580c] text-white text-[10px] font-measure font-bold px-2 py-0.5 rounded-full">
                      +{bleedMm} mm BleedBox ({bleedMethod})
                    </span>
                    <div className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={liveBleedPreview?.dataUrl ?? asset.originalUrl}
                        alt="Live bleed preview"
                        className="max-h-[440px] max-w-full block object-contain"
                      />
                      {liveBleedPreview && (
                        <div
                          style={{
                            left: `${liveBleedPreview.bleedPctX}%`,
                            right: `${liveBleedPreview.bleedPctX}%`,
                            top: `${liveBleedPreview.bleedPctY}%`,
                            bottom: `${liveBleedPreview.bleedPctY}%`,
                          }}
                          className="absolute border-2 border-[#16a34a] pointer-events-none"
                        >
                          <span className="absolute top-1 right-1 bg-[#16a34a] text-white text-[9px] font-measure font-bold px-1.5 py-0.5 rounded">
                            Trim Line
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tool.slug === "packaging-dieline" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-4">
            <h2 className="font-display text-lg font-extrabold text-[#1d352a]">
              1. PDF Dieline, Spot Plate &amp; Overprint Auditor
            </h2>
            {!asset ? (
              renderDropzone("Drop a Packaging / Label PDF to inspect CutContour, Crease, Spot UV & Overprint")
            ) : (
              <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1d352a] truncate">{asset.file.name}</span>
                  <label
                    htmlFor="tool-file-input"
                    className="text-xs font-bold text-[#ea580c] hover:underline cursor-pointer"
                  >
                    Replace PDF
                  </label>
                </div>

                {asset.pdfDeep && (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                        <div className="text-[10px] font-bold uppercase text-[#52685d]">
                          Technical Dieline Plates
                        </div>
                        <div className="font-measure text-sm font-bold text-[#1d352a] mt-1">
                          {asset.pdfDeep.technicalPlates.length > 0
                            ? asset.pdfDeep.technicalPlates.map((p) => p.name).join(", ")
                            : "None detected"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                        <div className="text-[10px] font-bold uppercase text-[#52685d]">
                          Overprint State
                        </div>
                        <div className="font-measure text-sm font-bold text-[#1d352a] mt-1">
                          {asset.pdfDeep.hasOverprint ? "Overprint ON" : "Knockout Default"}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                        <div className="text-[10px] font-bold uppercase text-[#52685d]">
                          Min BleedBox
                        </div>
                        <div
                          className={`font-measure text-sm font-bold mt-1 ${
                            (asset.pdfDeep.pageBoxes[0]?.minBleedMm ?? 0) >= 3
                              ? "text-[#15803d]"
                              : "text-[#c2410c]"
                          }`}
                        >
                          {asset.pdfDeep.pageBoxes[0]?.minBleedMm ?? 0} mm (Need ≥ 3–5 mm)
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                        <div className="text-[10px] font-bold uppercase text-[#52685d]">
                          White Overprint Trap
                        </div>
                        <div
                          className={`font-measure text-sm font-bold mt-1 ${
                            asset.pdfDeep.hasWhiteOverprintRisk ? "text-[#dc2626]" : "text-[#15803d]"
                          }`}
                        >
                          {asset.pdfDeep.hasWhiteOverprintRisk ? "Risk Found!" : "Safe"}
                        </div>
                      </div>
                    </div>

                    {asset.pdfDeep.spotPlates.length > 0 && (
                      <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3 space-y-1.5">
                        <div className="font-bold text-[#1d352a]">All Spot / Separation Plates</div>
                        <div className="flex flex-wrap gap-1.5">
                          {asset.pdfDeep.spotPlates.map((sp) => (
                            <span
                              key={sp.name}
                              className={`px-2.5 py-0.5 rounded-full font-measure text-[11px] font-bold ${
                                sp.category === "technical"
                                  ? "bg-[#fff5eb] border border-[#fdba74] text-[#9a3412]"
                                  : "bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d]"
                              }`}
                            >
                              {sp.name} ({sp.category})
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {asset.pdfDeep.duplicateSpotWarnings.length > 0 && (
                      <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] p-3 text-[#991b1b] font-semibold">
                        Duplicate Pantone swatches detected: {asset.pdfDeep.duplicateSpotWarnings.join("; ")}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-4">
            <h2 className="font-display text-lg font-extrabold text-[#1d352a]">
              2. 100% K-Black GS1 EAN-13 Vector Barcode Generator
            </h2>
            <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
              <p className="text-xs text-[#52685d] leading-relaxed">
                Retail scanners require barcodes printed strictly in single-ink <strong>C0 M0 Y0 K100</strong> with exact GS1 11X left and 7X right quiet zones.
              </p>

              <div className="space-y-1.5">
                <label htmlFor="ean13-input" className="text-xs font-bold text-[#3d5448] block">
                  First 12 Digits (13th GS1 check digit auto-calculated)
                </label>
                <input
                  id="ean13-input"
                  name="ean13"
                  type="text"
                  maxLength={13}
                  value={barcodeDigits}
                  onChange={(e) => setBarcodeDigits(e.target.value.replace(/\D/g, ""))}
                  className="w-full h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3.5 font-measure text-sm font-bold text-[#1d352a]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-[#3d5448]">GS1 Magnification (80%–200%)</span>
                  <span className="font-measure font-bold text-[#1d352a]">{barcodeMag}%</span>
                </div>
                <Slider
                  aria-label="GS1 magnification"
                  min={80}
                  max={200}
                  step={5}
                  value={[barcodeMag]}
                  onValueChange={(v) => setBarcodeMag(Array.isArray(v) ? v[0] : v)}
                />
              </div>

              <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-5 flex flex-col items-center gap-2">
                <svg
                  viewBox="0 0 113 70"
                  className="w-60 h-auto bg-white border border-[#dce7d8] p-2 rounded"
                  aria-label={`EAN-13 barcode ${eanEncoded.code13}`}
                >
                  {eanEncoded.modules.split("").map((bit, i) => {
                    if (bit !== "1") return null;
                    const isGuard = i < 3 || (i >= 45 && i < 50) || i >= 92;
                    return (
                      <rect
                        key={i}
                        x={11 + i}
                        y={4}
                        width={1}
                        height={isGuard ? 54 : 49}
                        fill="#000000"
                      />
                    );
                  })}
                  <text
                    x="56.5"
                    y="66"
                    textAnchor="middle"
                    fontSize="8.5"
                    fontFamily="monospace"
                    fill="#000000"
                  >
                    {`${eanEncoded.code13[0]} ${eanEncoded.code13.slice(1, 7)} ${eanEncoded.code13.slice(7)}`}
                  </text>
                </svg>
                <span className="font-measure text-[11px] text-[#15803d] font-bold">
                  EAN-13: {eanEncoded.code13} · Pure C0 M0 Y0 K100
                </span>
              </div>

              <Button
                disabled={exporting}
                onClick={() => void handleDownloadBarcodePdf()}
                className="w-full rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 pressable"
              >
                <Download className="size-4" />
                <span>Download 100% K Vector Barcode PDF</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {tool.slug === "spine-calculator" && (
        <div className="grid grid-cols-1 lg:grid-cols-[380px_minmax(0,1fr)] gap-6 items-start">
          <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
            <div className="grid grid-cols-2 gap-1.5 bg-[#f3f7f1] p-1 rounded-full">
              {(["paperback", "hardcover"] as const).map((bt) => (
                <button
                  key={bt}
                  type="button"
                  onClick={() => setSpineInput((s) => ({ ...s, bindingType: bt }))}
                  className={`py-1.5 rounded-full text-xs font-bold capitalize cursor-pointer ${
                    spineInput.bindingType === bt
                      ? "bg-[#ea580c] text-white shadow-2xs"
                      : "text-[#3d5448]"
                  }`}
                >
                  {bt}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="spine-pages" className="font-bold text-[#3d5448] block mb-1">
                  Total Pages
                </label>
                <input
                  id="spine-pages"
                  name="spine-pages"
                  type="number"
                  min={4}
                  max={1200}
                  value={spineInput.pageCount}
                  onChange={(e) =>
                    setSpineInput((s) => ({ ...s, pageCount: Math.max(4, Number(e.target.value) || 4) }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                />
              </div>
              <div>
                <label htmlFor="spine-bleed" className="font-bold text-[#3d5448] block mb-1">
                  Bleed (mm)
                </label>
                <input
                  id="spine-bleed"
                  name="spine-bleed"
                  type="number"
                  step={0.5}
                  min={0}
                  max={15}
                  value={spineInput.bleedMm}
                  onChange={(e) =>
                    setSpineInput((s) => ({ ...s, bleedMm: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                />
              </div>
              <div>
                <label htmlFor="spine-trim-w" className="font-bold text-[#3d5448] block mb-1">
                  Trim Width (mm)
                </label>
                <input
                  id="spine-trim-w"
                  name="spine-trim-w"
                  type="number"
                  min={80}
                  max={400}
                  value={spineInput.trimWidthMm}
                  onChange={(e) =>
                    setSpineInput((s) => ({ ...s, trimWidthMm: Number(e.target.value) || 148 }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                />
              </div>
              <div>
                <label htmlFor="spine-trim-h" className="font-bold text-[#3d5448] block mb-1">
                  Trim Height (mm)
                </label>
                <input
                  id="spine-trim-h"
                  name="spine-trim-h"
                  type="number"
                  min={100}
                  max={500}
                  value={spineInput.trimHeightMm}
                  onChange={(e) =>
                    setSpineInput((s) => ({ ...s, trimHeightMm: Number(e.target.value) || 210 }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                />
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <label htmlFor="spine-caliper" className="font-bold text-[#3d5448] block">
                Paper Caliper / KDP Preset
              </label>
              <select
                id="spine-caliper"
                name="spine-caliper"
                aria-label="Paper Caliper Preset"
                value={spineInput.caliperMmPerSheet}
                onChange={(e) =>
                  setSpineInput((s) => ({ ...s, caliperMmPerSheet: Number(e.target.value) }))
                }
                className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-semibold"
              >
                {PAPER_CALIPER_PRESETS.map((p) => (
                  <option key={p.id} value={p.caliperMm}>
                    {p.label} ({p.caliperMm} mm/sheet)
                  </option>
                ))}
              </select>
            </div>

            {spineInput.bindingType === "paperback" && (
              <div className="text-xs pt-2 border-t border-[#edf3eb]">
                <label htmlFor="spine-cover-allowance" className="font-bold text-[#3d5448] block mb-1">
                  Cover Cardstock &amp; Glue Allowance (mm)
                </label>
                <input
                  id="spine-cover-allowance"
                  name="spine-cover-allowance"
                  type="number"
                  step={0.1}
                  min={0}
                  max={5}
                  value={spineInput.coverAllowanceMm}
                  onChange={(e) =>
                    setSpineInput((s) => ({
                      ...s,
                      coverAllowanceMm: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                />
                <p className="text-[10px] text-[#52685d] mt-1">
                  Text block ({spineResult.textBlockMm.toFixed(2)} mm) + cover stock ({spineInput.coverAllowanceMm.toFixed(1)} mm) = {spineResult.spineWidthMm.toFixed(2)} mm spine.
                </p>
              </div>
            )}

            {spineInput.bindingType === "hardcover" && (
              <div className="grid grid-cols-2 gap-3 text-xs pt-2 border-t border-[#edf3eb]">
                <div>
                  <label htmlFor="spine-board" className="font-bold text-[#3d5448] block mb-1">
                    Board (mm)
                  </label>
                  <input
                    id="spine-board"
                    name="spine-board"
                    type="number"
                    step={0.5}
                    value={spineInput.boardThicknessMm}
                    onChange={(e) =>
                      setSpineInput((s) => ({
                        ...s,
                        boardThicknessMm: Number(e.target.value) || 2.5,
                      }))
                    }
                    className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                  />
                </div>
                <div>
                  <label htmlFor="spine-wrap" className="font-bold text-[#3d5448] block mb-1">
                    Wrap Turn-In (mm)
                  </label>
                  <input
                    id="spine-wrap"
                    name="spine-wrap"
                    type="number"
                    value={spineInput.wrapTurnInMm}
                    onChange={(e) =>
                      setSpineInput((s) => ({
                        ...s,
                        wrapTurnInMm: Number(e.target.value) || 15,
                      }))
                    }
                    className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure font-bold"
                  />
                </div>
              </div>
            )}

            <Button
              disabled={exporting}
              onClick={() => void handleDownloadSpineTemplate()}
              className="w-full rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 pressable"
            >
              <Download className="size-4" />
              <span>Download 1:1 Vector Cover PDF Template</span>
            </Button>
          </div>

          <div className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-5 shadow-2xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                <div className="text-[10px] font-bold uppercase text-[#52685d]">Spine Width</div>
                <div className="font-measure text-xl font-bold text-[#ea580c] mt-0.5">
                  {spineResult.spineWidthMm.toFixed(1)} mm
                </div>
              </div>
              <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                <div className="text-[10px] font-bold uppercase text-[#52685d]">Full Cover Width</div>
                <div className="font-measure text-xl font-bold text-[#1d352a] mt-0.5">
                  {spineResult.fullCoverWidthMm} mm
                </div>
              </div>
              <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                <div className="text-[10px] font-bold uppercase text-[#52685d]">Full Cover Height</div>
                <div className="font-measure text-xl font-bold text-[#1d352a] mt-0.5">
                  {spineResult.fullCoverHeightMm} mm
                </div>
              </div>
              <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3">
                <div className="text-[10px] font-bold uppercase text-[#52685d]">Physical Sheets</div>
                <div className="font-measure text-xl font-bold text-[#15803d] mt-0.5">
                  {spineResult.sheetCount}
                </div>
              </div>
            </div>

            {spineResult.warning && (
              <div className="rounded-xl bg-[#fff5eb] border border-[#fdba74] px-3.5 py-2.5 text-xs text-[#9a3412] font-semibold">
                {spineResult.warning}
              </div>
            )}

            <div className="drafting-mat rounded-xl p-6 flex items-center justify-center">
              <div
                style={{
                  aspectRatio: `${spineResult.fullCoverWidthMm} / ${spineResult.fullCoverHeightMm}`,
                }}
                className="w-full max-w-[540px] border-2 border-dashed border-[#ea580c] bg-[#fff5eb]/50 p-3 flex items-stretch gap-0 shadow-sm"
              >
                <div className="flex-1 bg-white border border-[#1d352a]/40 flex flex-col items-center justify-center p-3 text-center relative">
                  <span className="font-display text-xs font-extrabold text-[#1d352a]">BACK COVER</span>
                  <span className="font-measure text-[10px] text-[#52685d]">
                    {spineInput.trimWidthMm} × {spineInput.trimHeightMm} mm
                  </span>
                  <span className="mt-4 px-2 py-1 rounded border border-[#cbd5e1] bg-[#f8fafc] font-measure text-[8px] text-[#475569]">
                    ISBN Zone
                  </span>
                </div>
                <div
                  style={{
                    width: `${Math.max(5, (spineResult.spineWidthMm / spineResult.fullCoverWidthMm) * 100)}%`,
                  }}
                  className="bg-[#ecfdf3] border-y border-dashed border-[#16a34a] flex items-center justify-center overflow-hidden"
                >
                  <span className="font-measure text-[9px] font-bold text-[#15803d] -rotate-90 whitespace-nowrap">
                    {spineResult.spineWidthMm} mm
                  </span>
                </div>
                <div className="flex-1 bg-white border border-[#1d352a]/40 flex flex-col items-center justify-center p-3 text-center">
                  <span className="font-display text-xs font-extrabold text-[#1d352a]">FRONT COVER</span>
                  <span className="font-measure text-[10px] text-[#52685d]">
                    {spineInput.trimWidthMm} × {spineInput.trimHeightMm} mm
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tool.slug === "booklet-imposition" && (
        <div className="space-y-5">
          {!asset ? (
            renderDropzone("Drop any PDF to reorder pages into 4-page saddle-stitch booklet signatures")
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
              <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#edf3eb]">
                  <span className="text-xs font-bold text-[#1d352a] truncate">
                    {asset.file.name} ({asset.pageCount} pages)
                  </span>
                  <label
                    htmlFor="tool-file-input"
                    className="text-xs font-bold text-[#ea580c] hover:underline cursor-pointer"
                  >
                    Replace
                  </label>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#3d5448]">Output Press Sheet (2-Up Landscape)</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ["a4", "A4 (A5 book)"],
                        ["a3", "A3 (A4 book)"],
                        ["letter", "US Letter"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setBookletSheetPreset(id)}
                        className={`py-2 px-2 rounded-xl text-[11px] font-bold cursor-pointer ${
                          bookletSheetPreset === id
                            ? "bg-[#16a34a] text-white"
                            : "bg-[#f3f7f1] text-[#3d5448]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <label className="font-bold text-[#3d5448] block">Paper Stock (for Creep Math)</label>
                  <select
                    aria-label="Booklet paper stock"
                    value={bookletCaliper}
                    onChange={(e) => setBookletCaliper(Number(e.target.value))}
                    className="w-full h-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-semibold"
                  >
                    {PAPER_CALIPER_PRESETS.slice(0, 6).map((p) => (
                      <option key={p.id} value={p.caliperMm}>
                        {p.label} ({p.caliperMm} mm)
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="font-semibold text-[#1d352a]">Creep (Shingling) Compensation</span>
                  <Switch size="sm" checked={bookletCreep} onCheckedChange={setBookletCreep} />
                </label>

                <label className="flex items-center justify-between text-xs cursor-pointer">
                  <span className="font-semibold text-[#1d352a]">Center Fold Tick Marks</span>
                  <Switch
                    size="sm"
                    checked={bookletFoldTicks}
                    onCheckedChange={setBookletFoldTicks}
                  />
                </label>

                <Button
                  disabled={exporting}
                  onClick={() => void handleExportBooklet()}
                  className="w-full rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2 pressable"
                >
                  <Download className="size-4" />
                  <span>{exporting ? "Imposing Booklet..." : "Export Vector Booklet PDF"}</span>
                </Button>
              </div>

              {bookletSig && (
                <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#1d352a]">
                      {bookletSig.sheets.length} Duplex Sheet(s) · {bookletSig.paddedPages} Booklet Pages
                    </span>
                    <span className="font-measure font-bold text-[#15803d]">
                      {bookletSig.blanksAdded > 0
                        ? `+${bookletSig.blanksAdded} blank padding page(s)`
                        : "Exact multiple of 4"}{" "}
                      · Total Stack Creep {bookletSig.totalCreepMm.toFixed(2)} mm (Max Sheet Shift{" "}
                      {Math.max(0, ...bookletSig.sheets.map((s) => s.creepShiftMm)).toFixed(2)} mm)
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {bookletSig.sheets.map((s) => (
                      <div
                        key={s.sheetNumber}
                        className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-3.5 space-y-2 text-xs"
                      >
                        <div className="flex justify-between font-bold text-[#1d352a]">
                          <span>Physical Sheet #{s.sheetNumber}</span>
                          <span className="font-measure text-[11px] text-[#52685d]">
                            Creep +{s.creepShiftMm} mm
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="rounded-lg bg-white border border-[#cde0ca] p-2 text-center">
                            <div className="text-[10px] font-semibold text-[#16a34a] mb-1">
                              Front (Recto)
                            </div>
                            <div className="font-measure font-bold text-[#1d352a]">
                              [{s.frontLeft ?? "Blank"} | {s.frontRight ?? "Blank"}]
                            </div>
                          </div>
                          <div className="rounded-lg bg-white border border-[#fdba74] p-2 text-center">
                            <div className="text-[10px] font-semibold text-[#ea580c] mb-1">
                              Back (Verso)
                            </div>
                            <div className="font-measure font-bold text-[#1d352a]">
                              [{s.backLeft ?? "Blank"} | {s.backRight ?? "Blank"}]
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
