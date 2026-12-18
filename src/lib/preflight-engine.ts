import {
  computePageZonesMm,
  getBindingSpec,
  getOrientedDimensionsMm,
  getPaperSpec,
  getPrinterSpec,
  mmToCm,
  PrintSettings,
  ptToMm,
  twipsToMm,
} from "./print-standards";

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

  // Binding Gutter Check (supports left, right, top, and corner staple + duplex mirroring!)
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

    const renderScale = Math.min(1.45, 860 / Math.max(vp1.width, vp1.height));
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
      // scanned page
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

  // Compute effective scale %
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
  const JSZip = (await import("jszip")).default;
  const mammoth = await import("mammoth");

  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const docXmlText = await zip.file("word/document.xml")?.async("text");
  const targetPaper = getPaperSpec(settings.paperSizeId);
  const targetDims = getOrientedDimensionsMm(targetPaper, settings.orientation);
  const printer = getPrinterSpec(settings.printerProfileId);
  const binding = getBindingSpec(settings.bindingId);

  let widthMm = 215.9;
  let heightMm = 279.4;
  let marginsMm = {
    top: 25.4,
    right: 25.4,
    bottom: 25.4,
    left: 25.4,
    footer: 12.7,
    gutter: 0,
  };

  if (docXmlText) {
    const parser = new DOMParser();
    const xml = parser.parseFromString(docXmlText, "application/xml");
    const pgSz = xml.getElementsByTagName("w:pgSz")[0];
    if (pgSz) {
      widthMm = Number(twipsToMm(Number(pgSz.getAttribute("w:w") || "12240")).toFixed(1));
      heightMm = Number(twipsToMm(Number(pgSz.getAttribute("w:h") || "15840")).toFixed(1));
    }
    const pgMar = xml.getElementsByTagName("w:pgMar")[0];
    if (pgMar) {
      marginsMm = {
        top: Number(twipsToMm(Number(pgMar.getAttribute("w:top") || "1440")).toFixed(1)),
        right: Number(twipsToMm(Number(pgMar.getAttribute("w:right") || "1440")).toFixed(1)),
        bottom: Number(twipsToMm(Number(pgMar.getAttribute("w:bottom") || "1440")).toFixed(1)),
        left: Number(twipsToMm(Number(pgMar.getAttribute("w:left") || "1440")).toFixed(1)),
        footer: Number(twipsToMm(Number(pgMar.getAttribute("w:footer") || "720")).toFixed(1)),
        gutter: Number(twipsToMm(Number(pgMar.getAttribute("w:gutter") || "0")).toFixed(1)),
      };
    }
  }

  let lowResMediaCount = 0;
  const mediaEntries = Object.keys(zip.files).filter((k) =>
    /^word\/media\/.*\.(png|jpg|jpeg|webp)$/i.test(k)
  );
  for (const entry of mediaEntries.slice(0, 8)) {
    try {
      const blob = await zip.files[entry].async("blob");
      const bmp = await createImageBitmap(blob);
      if (bmp.width < 600 || bmp.height < 400) lowResMediaCount++;
      bmp.close();
    } catch {
      // skip
    }
  }

  const htmlResult = await mammoth.convertToHtml({ arrayBuffer });
  const rawTextResult = await mammoth.extractRawText({ arrayBuffer });
  const paragraphs = rawTextResult.value
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const estimatedPages = Math.max(1, Math.min(10, Math.ceil(Math.max(1, paragraphs.length * 2) / 30)));
  const pages: AnalyzedPage[] = [];
  const pxScale = 3.1;
  const canvasW = Math.round(widthMm * pxScale);
  const canvasH = Math.round(heightMm * pxScale);
  const chunkSize = Math.max(1, Math.ceil(paragraphs.length / estimatedPages));

  for (let p = 1; p <= estimatedPages; p++) {
    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvasW, canvasH);
      const leftPx = (marginsMm.left + marginsMm.gutter) * pxScale;
      const rightPx = marginsMm.right * pxScale;
      const topPx = marginsMm.top * pxScale;
      const bottomPx = marginsMm.bottom * pxScale;
      const usableW = Math.max(80, canvasW - leftPx - rightPx);

      ctx.fillStyle = "#0f1f18";
      let cursorY = topPx + 14;
      const slice = paragraphs.slice((p - 1) * chunkSize, p * chunkSize);
      for (let idx = 0; idx < slice.length; idx++) {
        const isHeading = idx === 0 && p === 1;
        ctx.font = isHeading ? "700 17px Georgia, serif" : "400 11px Georgia, serif";
        const lineHeight = isHeading ? 23 : 15.5;
        const words = slice[idx].split(/\s+/);
        let line = "";
        for (const word of words) {
          const test = line ? `${line} ${word}` : word;
          if (ctx.measureText(test).width > usableW && line) {
            if (cursorY < canvasH - bottomPx) ctx.fillText(line, leftPx, cursorY);
            cursorY += lineHeight;
            line = word;
          } else {
            line = test;
          }
        }
        if (line && cursorY < canvasH - bottomPx) {
          ctx.fillText(line, leftPx, cursorY);
          cursorY += lineHeight + 6;
        }
      }
      const footerY = canvasH - Math.max(6, marginsMm.footer) * pxScale;
      ctx.fillStyle = "#526058";
      ctx.font = "500 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`Page ${p} of ${estimatedPages}`, canvasW / 2, footerY);
      ctx.textAlign = "left";
    }

    const scan = inspectCanvasForCollisions(canvas, widthMm, heightMm, settings, p);
    pages.push({
      pageNumber: p,
      widthMm,
      heightMm,
      previewDataUrl: canvas.toDataURL("image/jpeg", 0.88),
      canvasWidth: canvasW,
      canvasHeight: canvasH,
      inkCoveragePercent: scan.inkCoveragePercent,
      isBlank: scan.isBlank,
      status: scan.status,
      hits: scan.hits,
      hasBottomFooterRisk: scan.hasBottomFooterRisk || marginsMm.footer < printer.hardwareMarginMm.bottom,
      hasBindingCollision:
        scan.hasBindingCollision ||
        (binding.visualType !== "none" && marginsMm.left + marginsMm.gutter < settings.bindingMarginMm),
      hasHardwareClip: scan.hasHardwareClip,
      docxMarginsMm: marginsMm,
    });
  }

  const issues: PreflightIssue[] = [];
  let score = 100;
  const allPageNums = pages.map((p) => p.pageNumber);

  if (Math.abs(widthMm - targetDims.widthMm) > 4 || Math.abs(heightMm - targetDims.heightMm) > 4) {
    score -= 22;
    issues.push({
      id: "docx-paper-mismatch",
      severity: "critical",
      category: "paper-size",
      title: `Word page size (${widthMm} × ${heightMm} mm) mismatches ${targetPaper.shortName}`,
      description: `Microsoft Word saved this file as ${
        Math.abs(widthMm - 215.9) < 2 ? "US Letter" : `${widthMm} × ${heightMm} mm`
      }, while target paper is ${targetPaper.shortName}.`,
      recommendation: `Change Word Layout > Size > ${targetPaper.shortName}, or Auto-Fix to a locked PDF.`,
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

  if (marginsMm.footer < printer.hardwareMarginMm.bottom + 1.5) {
    score -= 20;
    issues.push({
      id: "docx-footer-clip",
      severity: "critical",
      category: "footer",
      title: `Word footer distance (${marginsMm.footer} mm) risks cutoff`,
      description: `Footer sits inside ${printer.shortName} bottom ${printer.hardwareMarginMm.bottom} mm roller limit.`,
      recommendation: `Raise Footer-from-Bottom to ${Math.ceil(printer.hardwareMarginMm.bottom + 5)} mm or Auto-Fix.`,
      affectedPages: allPageNums,
      autoFixable: true,
      metricBadge: `${marginsMm.footer} mm footer`,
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
      title: "Word OOXML margins and page dimensions are print-safe",
      description: `Margins (${marginsMm.top}/${marginsMm.right}/${marginsMm.bottom}/${marginsMm.left} mm) pass ${printer.shortName} checks.`,
      recommendation: "Export as a locked PDF via Auto-Fix so print shop PCs never substitute fonts.",
      affectedPages: [],
      autoFixable: true,
      metricBadge: "DOCX Verified",
    });
  }

  score = Math.max(15, Math.min(100, score));
  const verdict = score >= 85 ? "print-proof" : score >= 58 ? "needs-attention" : "high-risk";
  const sheetsAtRisk = issues.some((i) => i.severity !== "pass") ? estimatedPages : 0;

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    fileKind: "docx",
    totalPages: estimatedPages,
    analyzedPages: estimatedPages,
    blankPages: [],
    dangerPagesCount: pages.filter((p) => p.status === "danger").length,
    warnPagesCount: pages.filter((p) => p.status === "warn").length,
    effectiveScalePercent: 100,
    score,
    verdict,
    issues,
    pages,
    docxHtmlPreview: htmlResult.value,
    detectedSourceSizeLabel: `${widthMm} × ${heightMm} mm (Word OOXML)`,
    ecoImpact: {
      sheetsAtRisk,
      greenCoinsReward: Math.max(15, sheetsAtRisk * 9 + 12),
      co2SavedGrams: Math.round(sheetsAtRisk * 4.6),
      waterSavedLiters: Number((sheetsAtRisk * 0.32).toFixed(1)),
    },
    analyzedAt: new Date().toISOString(),
  };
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
    : isImageLandscape
      ? "landscape"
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

  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(naturalWidth, naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(naturalWidth * scale);
  canvas.height = Math.round(naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const previewDataUrl = canvas.toDataURL("image/jpeg", 0.92);
  URL.revokeObjectURL(url);

  const hits: DangerZoneHit[] = [];
  const issues: PreflightIssue[] = [];
  let score = 100;

  if (effectiveDpi < 150) {
    score -= 36;
    issues.push({
      id: "photo-low-dpi",
      severity: "critical",
      category: "resolution",
      title: `Low print resolution (${effectiveDpi} DPI) will look pixelated`,
      description: `At ${targetPaper.shortName}, your ${naturalWidth} × ${naturalHeight} px image prints at ${effectiveDpi} DPI. Labs require 300 DPI.`,
      recommendation: "Choose a smaller print size or upload the original camera file.",
      affectedPages: [1],
      autoFixable: false,
      metricBadge: `${effectiveDpi} DPI`,
    });
  } else if (effectiveDpi < 240) {
    score -= 14;
    issues.push({
      id: "photo-medium-dpi",
      severity: "warning",
      category: "resolution",
      title: `Moderate sharpness (${effectiveDpi} DPI)`,
      description: "Fine details may look slightly soft at arm length compared to 300 DPI.",
      recommendation: "Inspect sharpness in 1:1 Scale before ordering lab prints.",
      affectedPages: [1],
      autoFixable: false,
      metricBadge: `${effectiveDpi} DPI`,
    });
  } else {
    issues.push({
      id: "photo-sharp-dpi",
      severity: "pass",
      category: "resolution",
      title: `Studio-grade sharpness (${effectiveDpi} DPI)`,
      description: `${naturalWidth} × ${naturalHeight} px exceeds optical photo lab standards for ${targetPaper.shortName}.`,
      recommendation: "Ready for Frontier, Noritsu, or Dye-Sub lab printing.",
      affectedPages: [],
      autoFixable: false,
      metricBadge: `${effectiveDpi} DPI`,
    });
  }

  if (cropLossPercent >= 6) {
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
      recommendation: "Switch to 'Fit full frame (4 mm white border)' and Auto-Fix to save 100% of the subject.",
      affectedPages: [1],
      autoFixable: true,
      metricBadge: `${cropLossPercent}% crop`,
    });
  }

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
