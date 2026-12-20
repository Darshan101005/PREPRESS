import {
  computePageZonesMm,
  getBindingSpec,
  getOrientedDimensionsMm,
  getPaperSpec,
  getPrinterSpec,
  mmToCm,
  PrintSettings,
  ptToMm,
} from "./print-standards";
import {
  parseDocxDocument,
  probeDocxDimensionsMm,
  renderDocxToCanvases,
} from "./docx-layout";

export type FileKind = "pdf" | "docx" | "image";
export type IssueSeverity = "critical" | "warning" | "tip" | "pass";
export type PageStatus = "danger" | "warn" | "safe" | "blank";

export interface PreflightIssue {
  id: string;
  severity: IssueSeverity;
  category:
    | "margin"
    | "binding"
    | "footer"
    | "paper-size"
    | "resolution"
    | "crop"
    | "ink"
    | "typography"
    | "blank";
  title: string;
  description: string;
  recommendation: string;
  affectedPages: number[];
  autoFixable: boolean;
  metricBadge?: string;
}

export interface DangerZoneHit {
  zone:
    | "top-hardware"
    | "bottom-hardware"
    | "left-hardware"
    | "right-hardware"
    | "binding-gutter"
    | "footer-clip"
    | "crop-loss";
  severity: "critical" | "warning";
  intrusionMm: number;
  label: string;
}

export interface AnalyzedPage {
  pageNumber: number;
  widthMm: number;
  heightMm: number;
  previewDataUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  inkCoveragePercent: number;
  isBlank: boolean;
  status: PageStatus;
  hits: DangerZoneHit[];
  minFontPt?: number;
  hasBottomFooterRisk: boolean;
  hasBindingCollision: boolean;
  hasHardwareClip: boolean;
  docxMarginsMm?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
    footer: number;
    gutter: number;
  };
}

export interface PhotoMetrics {
  naturalWidth: number;
  naturalHeight: number;
  effectiveDpi: number;
  aspectRatioImage: number;
  aspectRatioPrint: number;
  cropLossPercent: number;
  cropDirection: "horizontal" | "vertical" | "none";
  cropFractionEachSide: number;
  recommendedPrintSizeId: string;
}

export interface PreflightReport {
  fileName: string;
  fileSizeBytes: number;
  fileKind: FileKind;
  totalPages: number;
  analyzedPages: number;
  blankPages: number[];
  dangerPagesCount: number;
  warnPagesCount: number;
  effectiveScalePercent: number;
  score: number;
  verdict: "print-proof" | "needs-attention" | "high-risk";
  issues: PreflightIssue[];
  pages: AnalyzedPage[];
  photoMetrics?: PhotoMetrics;
  docxHtmlPreview?: string;
  detectedSourceSizeLabel: string;
  ecoImpact: {
    sheetsAtRisk: number;
    greenCoinsReward: number;
    co2SavedGrams: number;
    waterSavedLiters: number;
  };
  analyzedAt: string;
}

function isInkPixel(r: number, g: number, b: number, a: number): boolean {
  if (a < 25) return false;
  return r < 238 || g < 238 || b < 238;
}

function inspectCanvasForCollisions(
  canvas: HTMLCanvasElement,
  pageWidthMm: number,
  pageHeightMm: number,
  settings: PrintSettings,
  pageNumber: number
): {
  hits: DangerZoneHit[];
  inkCoveragePercent: number;
  isBlank: boolean;
  status: PageStatus;
  hasBottomFooterRisk: boolean;
  hasBindingCollision: boolean;
  hasHardwareClip: boolean;
} {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      hits: [],
      inkCoveragePercent: 0,
      isBlank: false,
      status: "safe",
      hasBottomFooterRisk: false,
      hasBindingCollision: false,
      hasHardwareClip: false,
    };
  }

  const w = canvas.width;
  const h = canvas.height;
  const imgData = ctx.getImageData(0, 0, w, h).data;
  const pxPerMmX = w / pageWidthMm;
  const pxPerMmY = h / pageHeightMm;
  const zones = computePageZonesMm(settings, pageNumber);

  let sampledTotal = 0;
  let sampledInk = 0;
  for (let y = 0; y < h; y += 3) {
    for (let x = 0; x < w; x += 3) {
      const idx = (y * w + x) * 4;
      sampledTotal++;
      if (isInkPixel(imgData[idx], imgData[idx + 1], imgData[idx + 2], imgData[idx + 3])) {
        sampledInk++;
      }
    }
  }
  const exactCoverage = sampledTotal > 0 ? (sampledInk / sampledTotal) * 100 : 0;
  const inkCoveragePercent = Math.round(exactCoverage);
  const isBlank = exactCoverage < 0.08;

  if (isBlank) {
    return {
      hits: [],
      inkCoveragePercent: 0,
      isBlank: true,
      status: "blank",
      hasBottomFooterRisk: false,
      hasBindingCollision: false,
      hasHardwareClip: false,
    };
  }

  const countInkInRect = (x0: number, y0: number, x1: number, y1: number) => {
    const sx = Math.max(0, Math.floor(x0));
    const sy = Math.max(0, Math.floor(y0));
    const ex = Math.min(w, Math.ceil(x1));
    const ey = Math.min(h, Math.ceil(y1));
    let ink = 0;
    for (let y = sy; y < ey; y += 2) {
      for (let x = sx; x < ex; x += 2) {
        const idx = (y * w + x) * 4;
        if (isInkPixel(imgData[idx], imgData[idx + 1], imgData[idx + 2], imgData[idx + 3])) {
          ink++;
        }
      }
    }
    return ink;
  };

  const hits: DangerZoneHit[] = [];
  let hasBottomFooterRisk = false;
  let hasBindingCollision = false;
  let hasHardwareClip = false;

  const topHwPx = zones.hardware.top * pxPerMmY;
  const bottomHwPx = zones.hardware.bottom * pxPerMmY;
  const leftHwPx = zones.hardware.left * pxPerMmX;
  const rightHwPx = zones.hardware.right * pxPerMmX;

  if (countInkInRect(leftHwPx, 0, w - rightHwPx, topHwPx) > 18) {
    hasHardwareClip = true;
    hits.push({
      zone: "top-hardware",
      severity: "critical",
      intrusionMm: zones.hardware.top,
      label: `Content enters top ${zones.hardware.top.toFixed(1)} mm non-printable edge`,
    });
  }

  if (countInkInRect(leftHwPx, h - bottomHwPx, w - rightHwPx, h) > 14) {
    hasHardwareClip = true;
    hasBottomFooterRisk = true;
    hits.push({
      zone: "footer-clip",
      severity: "critical",
      intrusionMm: zones.hardware.bottom,
      label: `Bottom footer or page number inside ${zones.hardware.bottom.toFixed(1)} mm roller clip zone`,
    });
  } else {
    const tightFooterPx = (zones.hardware.bottom + 3.5) * pxPerMmY;
    if (countInkInRect(w * 0.2, h - tightFooterPx, w * 0.8, h - bottomHwPx) > 16) {
      hasBottomFooterRisk = true;
      hits.push({
        zone: "bottom-hardware",
        severity: "warning",
        intrusionMm: zones.hardware.bottom + 3.5,
        label: `Footer sits within ${(zones.hardware.bottom + 3.5).toFixed(1)} mm of bottom trim edge`,
      });
    }
  }

  if (countInkInRect(0, topHwPx, leftHwPx, h - bottomHwPx) > 18) {
    hasHardwareClip = true;
    hits.push({
      zone: "left-hardware",
      severity: "critical",
      intrusionMm: zones.hardware.left,
      label: `Left edge content enters ${zones.hardware.left.toFixed(1)} mm non-printable margin`,
    });
  }

  if (countInkInRect(w - rightHwPx, topHwPx, w, h - bottomHwPx) > 18) {
    hasHardwareClip = true;
    hits.push({
      zone: "right-hardware",
      severity: "critical",
      intrusionMm: zones.hardware.right,
      label: `Right edge content enters ${zones.hardware.right.toFixed(1)} mm non-printable margin`,
    });
  }

  if (zones.bindingGutterMm > 0 && zones.bindingEdge !== "none") {
    const bindingSpec = getBindingSpec(settings.bindingId);
    if (zones.bindingEdge === "corner") {
      const cornerPx = zones.bindingHoleZoneMm * pxPerMmX;
      if (countInkInRect(0, 0, cornerPx, cornerPx) > 12) {
        hasBindingCollision = true;
        hits.push({
          zone: "binding-gutter",
          severity: "warning",
          intrusionMm: zones.bindingHoleZoneMm,
          label: `Top-left corner content overlaps ${zones.bindingHoleZoneMm} mm staple zone`,
        });
      }
    } else if (zones.bindingEdge === "top") {
      const gutterPy = zones.bindingGutterMm * pxPerMmY;
      const holePy = zones.bindingHoleZoneMm * pxPerMmY;
      if (countInkInRect(leftHwPx, 0, w - rightHwPx, holePy) > 16) {
        hasBindingCollision = true;
        hits.push({
          zone: "binding-gutter",
          severity: "critical",
          intrusionMm: zones.bindingHoleZoneMm,
          label: `Text enters top ${bindingSpec.shortName} punch zone (${zones.bindingHoleZoneMm.toFixed(1)} mm)`,
        });
      } else if (countInkInRect(leftHwPx, 0, w - rightHwPx, gutterPy) > 22) {
        hasBindingCollision = true;
        hits.push({
          zone: "binding-gutter",
          severity: "warning",
          intrusionMm: zones.bindingGutterMm,
          label: `Content sits inside top ${zones.bindingGutterMm} mm binding gutter`,
        });
      }
    } else {
      const gutterPx = zones.bindingGutterMm * pxPerMmX;
      const holePx = zones.bindingHoleZoneMm * pxPerMmX;
      const gx0 = zones.bindingEdge === "left" ? 0 : w - gutterPx;
      const gx1 = zones.bindingEdge === "left" ? gutterPx : w;
      const hx0 = zones.bindingEdge === "left" ? 0 : w - holePx;
      const hx1 = zones.bindingEdge === "left" ? holePx : w;

      if (countInkInRect(hx0, topHwPx, hx1, h - bottomHwPx) > 16) {
        hasBindingCollision = true;
        hits.push({
          zone: "binding-gutter",
          severity: "critical",
          intrusionMm: zones.bindingHoleZoneMm,
          label: `Text enters ${bindingSpec.shortName} punch/spine zone (${zones.bindingHoleZoneMm.toFixed(1)} mm ${zones.bindingEdge})`,
        });
      } else if (countInkInRect(gx0, topHwPx, gx1, h - bottomHwPx) > 22) {
        hasBindingCollision = true;
        hits.push({
          zone: "binding-gutter",
          severity: "warning",
          intrusionMm: zones.bindingGutterMm,
          label: `Content sits inside ${zones.bindingGutterMm} mm ${bindingSpec.shortName} gutter`,
        });
      }
    }
  }

  const hasCrit = hits.some((x) => x.severity === "critical");
  const status: PageStatus = hasCrit ? "danger" : hits.length > 0 ? "warn" : "safe";

  return {
    hits,
    inkCoveragePercent,
    isBlank: false,
    status,
    hasBottomFooterRisk,
    hasBindingCollision,
    hasHardwareClip,
  };
}

export async function analyzeFile(file: File, settings: PrintSettings): Promise<PreflightReport> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".pdf") || file.type === "application/pdf") {
    return analyzePdfFile(file, settings);
  }
  if (
    lower.endsWith(".docx") ||
    file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return analyzeDocxFile(file, settings);
  }
  if (file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|bmp)$/i.test(lower)) {
    return analyzePhotoFile(file, settings);
  }
  throw new Error("Unsupported file format. Please choose a PDF, Word (.docx), or Photo (JPG, PNG, WebP).");
}

async function analyzePdfFile(file: File, settings: PrintSettings): Promise<PreflightReport> {
  const pdfjs = await import("pdfjs-dist");
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.js`;

  const arrayBuffer = await file.arrayBuffer();
  const dataCopy = new Uint8Array(arrayBuffer);

  let pdf;
  try {
    const loadingTask = pdfjs.getDocument({ data: dataCopy.slice() });
    pdf = await loadingTask.promise;
  } catch {
    const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs");
    (globalThis as unknown as { pdfjsWorker?: unknown }).pdfjsWorker = workerMod;
    const retryTask = pdfjs.getDocument({ data: dataCopy.slice() });
    pdf = await retryTask.promise;
  }

  const totalPages = pdf.numPages;
  const maxInspectPages = Math.min(totalPages, 20);
  const targetPaper = getPaperSpec(settings.paperSizeId);
  const targetDims = getOrientedDimensionsMm(targetPaper, settings.orientation);
  const printer = getPrinterSpec(settings.printerProfileId);
  const binding = getBindingSpec(settings.bindingId);

  const pages: AnalyzedPage[] = [];
  const sizeMismatchPages: number[] = [];
  const footerRiskPages: number[] = [];
  const bindingRiskPages: number[] = [];
  const hardwareClipPages: number[] = [];
  const heavyInkPages: number[] = [];
  const microFontPages: number[] = [];
  const blankPages: number[] = [];

  for (let i = 1; i <= maxInspectPages; i++) {
    const page = await pdf.getPage(i);
    const vp1 = page.getViewport({ scale: 1 });
    const widthMm = ptToMm(vp1.width);
    const heightMm = ptToMm(vp1.height);

    if (Math.abs(widthMm - targetDims.widthMm) > 4 || Math.abs(heightMm - targetDims.heightMm) > 4) {
      sizeMismatchPages.push(i);
    }

    const renderScale = Math.min(2.2, 1500 / Math.max(vp1.width, vp1.height));
    const vp = page.getViewport({ scale: renderScale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d");

    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
    }

    let minFontPt: number | undefined;
    try {
      const textContent = await page.getTextContent();
      for (const item of textContent.items) {
        if ("str" in item && item.str.trim().length > 2 && "transform" in item) {
          const fontHeightPt = Math.hypot(item.transform[0], item.transform[1]);
          if (fontHeightPt > 1.5 && (minFontPt === undefined || fontHeightPt < minFontPt)) {
            minFontPt = Number(fontHeightPt.toFixed(1));
          }
        }
      }
      if (minFontPt !== undefined && minFontPt < 7.0) {
        microFontPages.push(i);
      }
    } catch {
    }

    const scan = inspectCanvasForCollisions(canvas, widthMm, heightMm, settings, i);
    if (scan.isBlank) blankPages.push(i);
    if (scan.hasBottomFooterRisk) footerRiskPages.push(i);
    if (scan.hasBindingCollision) bindingRiskPages.push(i);
    if (scan.hasHardwareClip) hardwareClipPages.push(i);
    if (scan.inkCoveragePercent > 34) heavyInkPages.push(i);

    pages.push({
      pageNumber: i,
      widthMm: Number(widthMm.toFixed(1)),
      heightMm: Number(heightMm.toFixed(1)),
      previewDataUrl: canvas.toDataURL("image/jpeg", 0.88),
      canvasWidth: canvas.width,
      canvasHeight: canvas.height,
      inkCoveragePercent: scan.inkCoveragePercent,
      isBlank: scan.isBlank,
      status: scan.status,
      hits: scan.hits,
      minFontPt,
      hasBottomFooterRisk: scan.hasBottomFooterRisk,
      hasBindingCollision: scan.hasBindingCollision,
      hasHardwareClip: scan.hasHardwareClip,
    });
  }

  const firstPage = pages[0];
  let effectiveScalePercent = 100;
  if (firstPage && settings.scaleMode === "fit") {
    const hw = settings.printerProfileId === "custom" ? settings.customMarginsMm : printer.hardwareMarginMm;
    const availW = targetDims.widthMm - hw.left - hw.right;
    const availH = targetDims.heightMm - hw.top - hw.bottom;
    effectiveScalePercent = Math.round(Math.min(availW / firstPage.widthMm, availH / firstPage.heightMm) * 100);
  } else if (firstPage && settings.scaleMode === "fill") {
    effectiveScalePercent = Math.round(
      Math.max(targetDims.widthMm / firstPage.widthMm, targetDims.heightMm / firstPage.heightMm) * 100
    );
  }

  const issues: PreflightIssue[] = [];
  let score = 100;

  if (bindingRiskPages.length > 0 && binding.visualType !== "none") {
    const isCritical = pages.some((p) =>
      p.hits.some((h) => h.zone === "binding-gutter" && h.severity === "critical")
    );
    score -= isCritical ? 28 : 16;
    issues.push({
      id: "binding-gutter-collision",
      severity: isCritical ? "critical" : "warning",
      category: "binding",
      title: `${binding.shortName} will punch or hide content`,
      description: `Detected content inside the ${settings.bindingMarginMm} mm (${mmToCm(settings.bindingMarginMm)} cm) ${settings.bindingSide} binding margin on ${bindingRiskPages.length} page(s). ${
        settings.duplexMode !== "single" ? "Double-sided mode alternates spine edges on even pages." : ""
      }`,
      recommendation: `Shift content inward by ${settings.bindingMarginMm} mm or download the Auto-Fixed vector PDF.`,
      affectedPages: bindingRiskPages,
      autoFixable: true,
      metricBadge: `${settings.bindingMarginMm} mm gutter`,
    });
  }

  if (footerRiskPages.length > 0) {
    score -= 24;
    const bottomHw =
      settings.printerProfileId === "custom"
        ? settings.customMarginsMm.bottom
        : printer.hardwareMarginMm.bottom;
    issues.push({
      id: "footer-page-number-clip",
      severity: "critical",
      category: "footer",
      title: "Bottom page numbers or footers risk clipping",
      description: `Ink detected within the bottom ${bottomHw} mm (${mmToCm(bottomHw)} cm) feed-roller grip zone of ${printer.shortName}.`,
      recommendation: `Lift footers above ${Math.ceil(bottomHw + 4)} mm from the bottom trim edge or run Auto-Fix.`,
      affectedPages: footerRiskPages,
      autoFixable: true,
      metricBadge: `${bottomHw} mm roller`,
    });
  }

  if (hardwareClipPages.length > 0) {
    score -= 18;
    const leftHw =
      settings.printerProfileId === "custom"
        ? settings.customMarginsMm.left
        : printer.hardwareMarginMm.left;
    issues.push({
      id: "hardware-edge-clip",
      severity: "critical",
      category: "margin",
      title: "Content enters non-printable printer edges",
      description: `Text or borders extend into the unprintable ${leftHw} mm physical border on ${hardwareClipPages.length} page(s).`,
      recommendation: `Keep content inside safe margins or export the corrected vector PDF.`,
      affectedPages: hardwareClipPages,
      autoFixable: true,
      metricBadge: `${leftHw} mm edge`,
    });
  }

  if (sizeMismatchPages.length > 0 && firstPage) {
    score -= 15;
    issues.push({
      id: "paper-size-mismatch",
      severity: "warning",
      category: "paper-size",
      title: `Page size mismatch vs ${targetPaper.shortName}`,
      description: `Source PDF measures ${firstPage.widthMm} × ${firstPage.heightMm} mm, while target paper is ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm).`,
      recommendation: `Use Auto-Fix to cleanly re-canvas every page onto exact ${targetPaper.shortName} stock.`,
      affectedPages: sizeMismatchPages,
      autoFixable: true,
      metricBadge: `${firstPage.widthMm}×${firstPage.heightMm}`,
    });
  }

  if (blankPages.length > 0) {
    score -= 5;
    issues.push({
      id: "blank-pages-detected",
      severity: "tip",
      category: "blank",
      title: `${blankPages.length} blank page(s) detected`,
      description: `Page(s) ${blankPages.join(", ")} contain no visible ink and will waste sheets and print-shop charges.`,
      recommendation: `Keep "Remove blank pages in fix" enabled to strip them automatically during Auto-Fix.`,
      affectedPages: blankPages,
      autoFixable: true,
      metricBadge: `${blankPages.length} blank`,
    });
  }

  if (microFontPages.length > 0) {
    score -= 8;
    issues.push({
      id: "small-typography",
      severity: "warning",
      category: "typography",
      title: "Small text below 7 pt may blur on paper",
      description: `Found body or footnote typography under 7 pt on ${microFontPages.length} page(s).`,
      recommendation: "Inspect legibility in 1:1 Card Scale mode or raise body font size to 9–11 pt.",
      affectedPages: microFontPages,
      autoFixable: false,
      metricBadge: "< 7 pt",
    });
  }

  if (heavyInkPages.length > 0) {
    score -= 6;
    issues.push({
      id: "heavy-ink-coverage",
      severity: "tip",
      category: "ink",
      title: "High ink density detected (paper curl & cost risk)",
      description: `Ink coverage exceeds 34% on ${heavyInkPages.length} page(s), increasing print shop surcharges.`,
      recommendation: "Consider B&W mode for drafts or lighten heavy dark background fills.",
      affectedPages: heavyInkPages,
      autoFixable: false,
      metricBadge: `${Math.max(...pages.map((p) => p.inkCoveragePercent))}% ink`,
    });
  }

  if (issues.length === 0) {
    issues.push({
      id: "all-clear",
      severity: "pass",
      category: "margin",
      title: "All margins, binding clearance, and dimensions passed",
      description: `Your ${totalPages}-page PDF complies cleanly with ${printer.shortName} limits on ${targetPaper.shortName}.`,
      recommendation: "Verify physical scale in 3D Desk or 1:1 Scale before printing.",
      affectedPages: [],
      autoFixable: false,
      metricBadge: "Print-Proof",
    });
  }

  score = Math.max(8, Math.min(100, score));
  const verdict = score >= 85 ? "print-proof" : score >= 58 ? "needs-attention" : "high-risk";
  const dangerPagesCount = pages.filter((p) => p.status === "danger").length;
  const warnPagesCount = pages.filter((p) => p.status === "warn").length;

  const sheetsAtRisk =
    dangerPagesCount > 0 || warnPagesCount > 0 || blankPages.length > 0
      ? Math.max(1, settings.duplexMode !== "single" ? Math.ceil(totalPages / 2) : totalPages)
      : 0;

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileKind: "pdf",
    totalPages,
    analyzedPages: pages.length,
    blankPages,
    dangerPagesCount,
    warnPagesCount,
    effectiveScalePercent,
    score,
    verdict,
    issues,
    pages,
    detectedSourceSizeLabel: firstPage
      ? `${firstPage.widthMm} × ${firstPage.heightMm} mm (${mmToCm(firstPage.widthMm)} × ${mmToCm(firstPage.heightMm)} cm)`
      : `${targetDims.widthMm} × ${targetDims.heightMm} mm`,
    ecoImpact: {
      sheetsAtRisk,
      greenCoinsReward: Math.max(15, sheetsAtRisk * 8 + 10),
      co2SavedGrams: Math.round(sheetsAtRisk * 4.6),
      waterSavedLiters: Number((sheetsAtRisk * 0.32).toFixed(1)),
    },
    analyzedAt: new Date().toISOString(),
  };
}

async function analyzeDocxFile(file: File, settings: PrintSettings): Promise<PreflightReport> {
  const arrayBuffer = await file.arrayBuffer();
  const parsed = await parseDocxDocument(arrayBuffer);

  const targetPaper = getPaperSpec(settings.paperSizeId);
  const targetDims = getOrientedDimensionsMm(targetPaper, settings.orientation);
  const printer = getPrinterSpec(settings.printerProfileId);
  const binding = getBindingSpec(settings.bindingId);
  const zonesP1 = computePageZonesMm(settings, 1);

  const { widthMm, heightMm, marginsMm, lowResMediaCount } = parsed;

  const renderedPages = await renderDocxToCanvases(parsed, 4.6, 30, arrayBuffer);
  const totalPages = Math.max(1, renderedPages.length);
  const pages: AnalyzedPage[] = [];

  for (const rp of renderedPages) {
    const scan = inspectCanvasForCollisions(rp.canvas, widthMm, heightMm, settings, rp.pageNumber);
    const pageZones = computePageZonesMm(settings, rp.pageNumber);
    const footerClipsRoller = parsed.hasActualFooter && marginsMm.footer < pageZones.hardware.bottom;
    const bindingTight =
      binding.visualType !== "none" && marginsMm.left + marginsMm.gutter < settings.bindingMarginMm;

    pages.push({
      pageNumber: rp.pageNumber,
      widthMm,
      heightMm,
      previewDataUrl: rp.canvas.toDataURL("image/jpeg", 0.92),
      canvasWidth: rp.canvas.width,
      canvasHeight: rp.canvas.height,
      inkCoveragePercent: scan.inkCoveragePercent,
      isBlank: scan.isBlank,
      status: footerClipsRoller || bindingTight ? "danger" : scan.status,
      hits: scan.hits,
      hasBottomFooterRisk: scan.hasBottomFooterRisk || footerClipsRoller,
      hasBindingCollision: scan.hasBindingCollision || bindingTight,
      hasHardwareClip: scan.hasHardwareClip || footerClipsRoller,
      docxMarginsMm: {
        top: marginsMm.top,
        right: marginsMm.right,
        bottom: marginsMm.bottom,
        left: marginsMm.left,
        footer: marginsMm.footer,
        gutter: marginsMm.gutter,
      },
    });
  }

  const issues: PreflightIssue[] = [];
  let score = 100;
  const allPageNums = pages.map((p) => p.pageNumber);

  const sizeMatchesTarget =
    Math.abs(widthMm - targetDims.widthMm) <= 4 &&
    Math.abs(heightMm - targetDims.heightMm) <= 4;

  if (!sizeMatchesTarget) {
    const swappedDims = getOrientedDimensionsMm(
      targetPaper,
      settings.orientation === "portrait" ? "landscape" : "portrait"
    );
    const isOrientationOnlyMismatch =
      Math.abs(widthMm - swappedDims.widthMm) <= 4 &&
      Math.abs(heightMm - swappedDims.heightMm) <= 4;

    score -= isOrientationOnlyMismatch ? 14 : 22;
    issues.push({
      id: "docx-paper-mismatch",
      severity: isOrientationOnlyMismatch ? "warning" : "critical",
      category: "paper-size",
      title: isOrientationOnlyMismatch
        ? `Word file is ${parsed.orientation} (${widthMm} × ${heightMm} mm), target is ${settings.orientation}`
        : `Word page size (${widthMm} × ${heightMm} mm) mismatches ${targetPaper.shortName}`,
      description: isOrientationOnlyMismatch
        ? `Your Word document is laid out in ${parsed.orientation} ${targetPaper.shortName}, while target orientation is set to ${settings.orientation}.`
        : `Microsoft Word saved this file as ${
            Math.abs(widthMm - 215.9) < 2 && Math.abs(heightMm - 279.4) < 2
              ? "US Letter"
              : `${widthMm} × ${heightMm} mm`
          }, while target paper is ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm).`,
      recommendation: isOrientationOnlyMismatch
        ? `Switch Orientation to ${parsed.orientation === "landscape" ? "Landscape" : "Portrait"} in Printer & paper, or Auto-Fix to reflow.`
        : `Change Word Layout > Size > ${targetPaper.shortName}, or Auto-Fix to a locked PDF.`,
      affectedPages: allPageNums,
      autoFixable: true,
      metricBadge: `${widthMm}×${heightMm}`,
    });
  }

  const effectiveLeftMm = marginsMm.left + marginsMm.gutter;
  if (binding.visualType !== "none" && effectiveLeftMm < settings.bindingMarginMm + 3) {
    score -= 24;
    issues.push({
      id: "docx-binding-gutter",
      severity: "critical",
      category: "binding",
      title: `Inner margin (${effectiveLeftMm.toFixed(1)} mm) is too tight for ${binding.shortName}`,
      description: `Word has ${marginsMm.left} mm left + ${marginsMm.gutter} mm gutter. ${binding.shortName} requires ${settings.bindingMarginMm + 3} mm clearance.`,
      recommendation: `Increase Word Gutter to ${settings.bindingMarginMm} mm or Auto-Fix to PDF.`,
      affectedPages: allPageNums,
      autoFixable: true,
      metricBadge: `Need ${settings.bindingMarginMm + 3} mm`,
    });
  }

  const hwBottomMm = zonesP1.hardware.bottom;
  if (parsed.hasActualFooter && marginsMm.footer < hwBottomMm) {
    score -= 20;
    issues.push({
      id: "docx-footer-clip",
      severity: "critical",
      category: "footer",
      title: `Word footer distance (${marginsMm.footer} mm) sits inside bottom clip zone`,
      description: `Your Word footer is ${marginsMm.footer} mm from the bottom edge, inside ${printer.shortName}'s ${hwBottomMm} mm bottom roller grip.`,
      recommendation: `Raise Footer-from-Bottom to ${Math.ceil(hwBottomMm + 4)} mm or Auto-Fix to PDF.`,
      affectedPages: allPageNums,
      autoFixable: true,
      metricBadge: `${marginsMm.footer} mm < ${hwBottomMm} mm`,
    });
  } else if (parsed.hasActualFooter && marginsMm.footer < hwBottomMm + 2) {
    score -= 8;
    issues.push({
      id: "docx-footer-tight",
      severity: "warning",
      category: "footer",
      title: `Word footer (${marginsMm.footer} mm) is close to bottom roller edge`,
      description: `Footer sits within 2 mm of ${printer.shortName}'s ${hwBottomMm} mm non-printable bottom limit. Slight paper feed skew could clip descenders.`,
      recommendation: `Raise Footer-from-Bottom to ${Math.ceil(hwBottomMm + 4)} mm for extra safety.`,
      affectedPages: allPageNums,
      autoFixable: true,
      metricBadge: `${marginsMm.footer} mm footer`,
    });
  }

  if (
    marginsMm.top < zonesP1.hardware.top ||
    marginsMm.left < zonesP1.hardware.left ||
    marginsMm.right < zonesP1.hardware.right ||
    marginsMm.bottom < zonesP1.hardware.bottom
  ) {
    score -= 18;
    issues.push({
      id: "docx-margin-clip",
      severity: "critical",
      category: "margin",
      title: `Word margins enter ${printer.shortName} non-printable edge`,
      description: `Word margins are ${marginsMm.top}/${marginsMm.right}/${marginsMm.bottom}/${marginsMm.left} mm (T/R/B/L), which overlaps the printer's ${zonesP1.hardware.top}/${zonesP1.hardware.right}/${zonesP1.hardware.bottom}/${zonesP1.hardware.left} mm unprintable border.`,
      recommendation: "Increase page margins in Word or run Auto-Fix to safely reflow into print-safe margins.",
      affectedPages: allPageNums,
      autoFixable: true,
      metricBadge: "Margin clip",
    });
  }

  if (lowResMediaCount > 0) {
    score -= 12;
    issues.push({
      id: "docx-low-res-images",
      severity: "warning",
      category: "resolution",
      title: `${lowResMediaCount} embedded Word image(s) have low resolution`,
      description: "Embedded images below 600 px wide may appear soft or jagged in print.",
      recommendation: "Replace with 300 DPI originals and turn off Word image compression.",
      affectedPages: allPageNums,
      autoFixable: false,
      metricBadge: `${lowResMediaCount} image(s)`,
    });
  }

  if (issues.length === 0) {
    issues.push({
      id: "docx-pass",
      severity: "pass",
      category: "margin",
      title: "Word OOXML margins, tables, and page dimensions are print-safe",
      description: `Margins (${marginsMm.top}/${marginsMm.right}/${marginsMm.bottom}/${marginsMm.left} mm) and ${widthMm} × ${heightMm} mm sheet pass ${printer.shortName} checks.`,
      recommendation: "Export as a locked PDF via Auto-Fix so print shop PCs never substitute fonts or shift tables.",
      affectedPages: [],
      autoFixable: true,
      metricBadge: "DOCX Verified",
    });
  }

  score = Math.max(15, Math.min(100, score));
  const verdict = score >= 85 ? "print-proof" : score >= 58 ? "needs-attention" : "high-risk";
  const sheetsAtRisk = issues.some((i) => i.severity !== "pass") ? totalPages : 0;

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileKind: "docx",
    totalPages,
    analyzedPages: totalPages,
    blankPages: [],
    dangerPagesCount: pages.filter((p) => p.status === "danger").length,
    warnPagesCount: pages.filter((p) => p.status === "warn").length,
    effectiveScalePercent: 100,
    score,
    verdict,
    issues,
    pages,
    detectedSourceSizeLabel: `${widthMm} × ${heightMm} mm (Word ${parsed.orientation})`,
    ecoImpact: {
      sheetsAtRisk,
      greenCoinsReward: Math.max(15, sheetsAtRisk * 9 + 12),
      co2SavedGrams: Math.round(sheetsAtRisk * 4.6),
      waterSavedLiters: Number((sheetsAtRisk * 0.32).toFixed(1)),
    },
    analyzedAt: new Date().toISOString(),
  };
}

export async function probeDocumentOrientation(
  file: File
): Promise<"portrait" | "landscape"> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".docx")) {
    const dims = await probeDocxDimensionsMm(file);
    return dims?.orientation ?? "portrait";
  }
  if (lower.endsWith(".pdf") || file.type === "application/pdf") {
    try {
      const pdfjs = await import("pdfjs-dist");
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.js`;
      const buffer = await file.arrayBuffer();
      const dataCopy = new Uint8Array(buffer);
      let doc;
      try {
        doc = await pdfjs.getDocument({ data: dataCopy.slice() }).promise;
      } catch {
        const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs");
        (globalThis as unknown as { pdfjsWorker?: unknown }).pdfjsWorker = workerMod;
        doc = await pdfjs.getDocument({ data: dataCopy.slice() }).promise;
      }
      const p1 = await doc.getPage(1);
      const vp = p1.getViewport({ scale: 1 });
      void doc.cleanup();
      return vp.width > vp.height ? "landscape" : "portrait";
    } catch {
      return "portrait";
    }
  }
  return "portrait";
}

async function analyzePhotoFile(file: File, settings: PrintSettings): Promise<PreflightReport> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode image file."));
    el.src = url;
  });

  const naturalWidth = img.naturalWidth;
  const naturalHeight = img.naturalHeight;
  const isImageLandscape = naturalWidth > naturalHeight;

  const targetPaper = getPaperSpec(settings.paperSizeId);
  const effectiveOrientation = settings.paperSizeId.startsWith("photo-passport")
    ? "portrait"
    : settings.orientation;
  const targetDims = getOrientedDimensionsMm(targetPaper, effectiveOrientation);

  const widthInches = targetDims.widthMm / 25.4;
  const heightInches = targetDims.heightMm / 25.4;

  const aspectRatioImage = naturalWidth / naturalHeight;
  const aspectRatioPrint = targetDims.widthMm / targetDims.heightMm;

  let cropLossPercent = 0;
  let cropDirection: "horizontal" | "vertical" | "none" = "none";
  let cropFractionEachSide = 0;

  const ratioDiff = aspectRatioImage / aspectRatioPrint;
  if (Math.abs(ratioDiff - 1) > 0.025) {
    if (ratioDiff > 1) {
      cropDirection = "horizontal";
      const kept = aspectRatioPrint / aspectRatioImage;
      cropLossPercent = Math.round((1 - kept) * 100);
      cropFractionEachSide = (1 - kept) / 2;
    } else {
      cropDirection = "vertical";
      const kept = aspectRatioImage / aspectRatioPrint;
      cropLossPercent = Math.round((1 - kept) * 100);
      cropFractionEachSide = (1 - kept) / 2;
    }
  }

  const dpiX = naturalWidth / widthInches;
  const dpiY = naturalHeight / heightInches;
  const effectiveDpi = Math.round(
    settings.photoFitMode === "fill-crop" ? Math.max(dpiX, dpiY) : Math.min(dpiX, dpiY)
  );

  let recommendedPrintSizeId = "photo-4x6";
  if (Math.abs(aspectRatioImage - 4 / 3) < 0.1 || Math.abs(aspectRatioImage - 3 / 4) < 0.1) {
    recommendedPrintSizeId = "photo-6x8";
  } else if (Math.abs(aspectRatioImage - 1) < 0.08) {
    recommendedPrintSizeId = "photo-passport-us";
  }

  const maxDim = 1600;
  const scale = Math.min(1, maxDim / Math.max(naturalWidth, naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(naturalWidth * scale);
  canvas.height = Math.round(naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const previewDataUrl = canvas.toDataURL("image/jpeg", 0.94);
  URL.revokeObjectURL(url);

  const hits: DangerZoneHit[] = [];
  const issues: PreflightIssue[] = [];
  let score = 100;

  const targetDpi = Math.max(72, Math.min(1200, settings.photoTargetDpi || 300));
  const warnFloor = Math.round(targetDpi * 0.78);
  const critFloor = Math.round(targetDpi * 0.5);

  if (effectiveDpi < critFloor) {
    score -= 36;
    issues.push({
      id: "photo-low-dpi",
      severity: "critical",
      category: "resolution",
      title: `Image resolution (${effectiveDpi} DPI) is well below your ${targetDpi} DPI target`,
      description: `At ${targetPaper.shortName}, your ${naturalWidth} × ${naturalHeight} px image delivers ${effectiveDpi} DPI vs your selected ${targetDpi} DPI target.`,
      recommendation: "Lower Target DPI (e.g. 150–200 DPI for posters), pick a smaller print size, or upload a higher-res original.",
      affectedPages: [1],
      autoFixable: false,
      metricBadge: `${effectiveDpi} / ${targetDpi} DPI`,
    });
  } else if (effectiveDpi < warnFloor) {
    score -= 14;
    issues.push({
      id: "photo-medium-dpi",
      severity: "warning",
      category: "resolution",
      title: `Slightly under your ${targetDpi} DPI target (${effectiveDpi} DPI native)`,
      description: `Your ${naturalWidth} × ${naturalHeight} px source will upscale moderately to reach ${targetDpi} DPI at ${targetPaper.shortName}.`,
      recommendation: "Fine at normal viewing distance, or adjust Target DPI / print size to match native pixels.",
      affectedPages: [1],
      autoFixable: false,
      metricBadge: `${effectiveDpi} / ${targetDpi} DPI`,
    });
  } else {
    issues.push({
      id: "photo-sharp-dpi",
      severity: "pass",
      category: "resolution",
      title: `Meets your ${targetDpi} DPI target (${effectiveDpi} DPI native)`,
      description: `${naturalWidth} × ${naturalHeight} px satisfies your chosen ${targetDpi} DPI output resolution for ${targetPaper.shortName}.`,
      recommendation: "Ready to export at your chosen DPI with crisp detail.",
      affectedPages: [],
      autoFixable: false,
      metricBadge: `${effectiveDpi} / ${targetDpi} DPI`,
    });
  }

  if (cropLossPercent >= 6 && settings.photoFitMode === "fill-crop") {
    const severeCrop = cropLossPercent >= 16;
    score -= severeCrop ? 26 : 14;
    hits.push({
      zone: "crop-loss",
      severity: severeCrop ? "critical" : "warning",
      intrusionMm: Number(
        (
          cropFractionEachSide *
          (cropDirection === "horizontal" ? targetDims.widthMm : targetDims.heightMm)
        ).toFixed(1)
      ),
      label: `Photo lab will chop ${cropLossPercent}% off the ${
        cropDirection === "horizontal" ? "left & right" : "top & bottom"
      } edges`,
    });
    issues.push({
      id: "photo-aspect-crop",
      severity: severeCrop ? "critical" : "warning",
      category: "crop",
      title: `${cropLossPercent}% of your photo will be cropped at the lab`,
      description: `Image ratio (${aspectRatioImage.toFixed(2)}:1) differs from ${targetPaper.shortName} (${aspectRatioPrint.toFixed(2)}:1).`,
      recommendation: "Switch to White Border or adjust Crop Pan X/Y so key subjects stay safe.",
      affectedPages: [1],
      autoFixable: true,
      metricBadge: `${cropLossPercent}% crop`,
    });
  } else if (cropLossPercent >= 6 && settings.photoFitMode === "fit-border") {
    issues.push({
      id: "photo-border-protected",
      severity: "pass",
      category: "crop",
      title: "Full photo frame preserved with White Border",
      description: `0% edge crop on ${targetPaper.shortName}. Your entire ${naturalWidth} × ${naturalHeight} px frame fits cleanly inside the archival border.`,
      recommendation: "Ready to print with zero edge loss.",
      affectedPages: [],
      autoFixable: false,
      metricBadge: "0% crop",
    });
  }

  if (settings.mode === "photo") {
    issues.push({
      id: "photo-minilab-bleed",
      severity: "tip",
      category: "margin",
      title: "Photo Lab 2% edge overscan safety active",
      description: "Borderless minilabs expand prints ~2.5 mm past each trim edge.",
      recommendation: "Keep faces and text inside the green safe border.",
      affectedPages: [1],
      autoFixable: true,
      metricBadge: "2.5 mm safe",
    });
  }

  score = Math.max(18, Math.min(100, score));
  const verdict = score >= 84 ? "print-proof" : score >= 58 ? "needs-attention" : "high-risk";

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileKind: "image",
    totalPages: 1,
    analyzedPages: 1,
    blankPages: [],
    dangerPagesCount: hits.some((h) => h.severity === "critical") ? 1 : 0,
    warnPagesCount: hits.length > 0 && !hits.some((h) => h.severity === "critical") ? 1 : 0,
    effectiveScalePercent: 100,
    score,
    verdict,
    issues,
    pages: [
      {
        pageNumber: 1,
        widthMm: targetDims.widthMm,
        heightMm: targetDims.heightMm,
        previewDataUrl,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        inkCoveragePercent: 68,
        isBlank: false,
        status: hits.some((h) => h.severity === "critical")
          ? "danger"
          : hits.length > 0
            ? "warn"
            : "safe",
        hits,
        hasBottomFooterRisk: false,
        hasBindingCollision: false,
        hasHardwareClip: cropLossPercent >= 16,
      },
    ],
    photoMetrics: {
      naturalWidth,
      naturalHeight,
      effectiveDpi,
      aspectRatioImage,
      aspectRatioPrint,
      cropLossPercent,
      cropDirection,
      cropFractionEachSide,
      recommendedPrintSizeId,
    },
    detectedSourceSizeLabel: `${naturalWidth} × ${naturalHeight} px (${effectiveDpi} DPI at ${targetPaper.shortName})`,
    ecoImpact: {
      sheetsAtRisk: score < 84 ? 2 : 0,
      greenCoinsReward: score < 84 ? 25 : 15,
      co2SavedGrams: score < 84 ? 14 : 5,
      waterSavedLiters: score < 84 ? 1.2 : 0.4,
    },
    analyzedAt: new Date().toISOString(),
  };
}
