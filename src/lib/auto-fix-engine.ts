import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import {
  buildPrintShopInstructions,
  computePageZonesMm,
  getBindingSpec,
  getOrientedDimensionsMm,
  getPaperSpec,
  getPrinterSpec,
  mmToPt,
  PrintSettings,
} from "./print-standards";
import { PreflightReport } from "./preflight-engine";

export interface AutoFixResult {
  blob: Blob;
  fileName: string;
  mimeType: string;
  adjustmentsSummary: string[];
  fixedPreviewUrl?: string;
}

function stripExt(name: string): string {
  return name.replace(/\.[^.]+$/, "");
}

function drawCropMarks(
  page: ReturnType<PDFDocument["addPage"]>,
  bleedPt: number,
  trimW: number,
  trimH: number
) {
  const markLen = mmToPt(4.5);
  const offset = mmToPt(1.5);
  const color = rgb(0.15, 0.15, 0.15);
  const thickness = 0.5;
  const corners = [
    { x: bleedPt, y: bleedPt, dx: -1, dy: -1 },
    { x: bleedPt + trimW, y: bleedPt, dx: 1, dy: -1 },
    { x: bleedPt, y: bleedPt + trimH, dx: -1, dy: 1 },
    { x: bleedPt + trimW, y: bleedPt + trimH, dx: 1, dy: 1 },
  ];
  for (const c of corners) {
    page.drawLine({
      start: { x: c.x + c.dx * offset, y: c.y },
      end: { x: c.x + c.dx * (offset + markLen), y: c.y },
      thickness,
      color,
    });
    page.drawLine({
      start: { x: c.x, y: c.y + c.dy * offset },
      end: { x: c.x, y: c.y + c.dy * (offset + markLen) },
      thickness,
      color,
    });
  }
}

export function buildTextReportBlob(report: PreflightReport, settings: PrintSettings): Blob {
  const lines = [
    "============================================================",
    "PREPRESS: CLIENT-SIDE PRINT PREFLIGHT REPORT",
    "============================================================",
    `File: ${report.fileName}`,
    `Analyzed: ${new Date(report.analyzedAt).toLocaleString()}`,
    `Print Score: ${report.score}/100 (${report.verdict})`,
    `Total Pages: ${report.totalPages} (Blank: ${report.blankPages.length})`,
    "",
    buildPrintShopInstructions(report.fileName, report.totalPages, report.blankPages.length, settings),
    "",
    "--- DIAGNOSTIC FINDINGS ---",
    ...report.issues.map(
      (i, idx) =>
        `${idx + 1}. [${i.severity.toUpperCase()}] ${i.title}\n   ${i.description}\n   Fix: ${i.recommendation}`
    ),
  ];
  return new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
}

export async function runAutoFix(
  file: File,
  report: PreflightReport,
  settings: PrintSettings,
  options?: { passportSheetMode?: boolean }
): Promise<AutoFixResult> {
  if (report.fileKind === "pdf") {
    return autoFixPdf(file, report, settings);
  }
  if (report.fileKind === "docx") {
    return autoFixDocxToPdf(file, settings);
  }
  return autoFixPhoto(file, settings, options?.passportSheetMode);
}

async function autoFixPdf(
  file: File,
  report: PreflightReport,
  settings: PrintSettings
): Promise<AutoFixResult> {
  const bytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();

  const targetPaper = getPaperSpec(settings.paperSizeId);
  const targetDims = getOrientedDimensionsMm(targetPaper, settings.orientation);
  const printer = getPrinterSpec(settings.printerProfileId);
  const binding = getBindingSpec(settings.bindingId);

  const trimW = mmToPt(targetDims.widthMm);
  const trimH = mmToPt(targetDims.heightMm);
  const bleedMm = settings.includeBleedMarks ? 6 : 0;
  const bleedPt = mmToPt(bleedMm);

  const srcPages = srcDoc.getPages();
  const blankSet = new Set(settings.overlays.removeBlankPages ? report.blankPages : []);
  const keptIndices = srcPages
    .map((_, idx) => idx)
    .filter((idx) => !blankSet.has(idx + 1));
  const pagesToEmbed = keptIndices.map((idx) => srcPages[idx]);
  const embeddedPages = await outDoc.embedPages(pagesToEmbed);

  for (let i = 0; i < embeddedPages.length; i++) {
    const pageNum = i + 1;
    const embedded = embeddedPages[i];
    const zones = computePageZonesMm(settings, pageNum);
    const outPage = outDoc.addPage([trimW + bleedPt * 2, trimH + bleedPt * 2]);

    const padLeft = mmToPt(
      Math.max(
        zones.hardware.left + 2.5,
        zones.bindingEdge === "left" ? zones.bindingGutterMm + 2 : zones.hardware.left + 2.5
      )
    );
    const padRight = mmToPt(
      Math.max(
        zones.hardware.right + 2.5,
        zones.bindingEdge === "right" ? zones.bindingGutterMm + 2 : zones.hardware.right + 2.5
      )
    );
    const padTop = mmToPt(
      Math.max(
        zones.hardware.top + 3,
        zones.bindingEdge === "top" ? zones.bindingGutterMm + 2 : zones.hardware.top + 3
      )
    );
    const padBottom = mmToPt(zones.hardware.bottom + 3.5);

    const safeW = Math.max(72, trimW - padLeft - padRight);
    const safeH = Math.max(72, trimH - padTop - padBottom);

    const scale = Math.min(1, safeW / embedded.width, safeH / embedded.height);
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;

    outPage.drawPage(embedded, {
      x: bleedPt + padLeft + (safeW - drawW) / 2,
      y: bleedPt + padBottom + (safeH - drawH) / 2,
      width: drawW,
      height: drawH,
    });

    if (settings.includeBleedMarks) {
      drawCropMarks(outPage, bleedPt, trimW, trimH);
    }
  }

  const savedBytes = await outDoc.save();
  const blob = new Blob([new Uint8Array(savedBytes)], { type: "application/pdf" });

  const adjustmentsSummary = [
    `Standardized ${embeddedPages.length} vector page(s) to ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm).`,
    `Lifted content clear of ${printer.shortName} non-printable edges and bottom roller clip band.`,
    binding.visualType !== "none"
      ? `Protected ${settings.bindingMarginMm} mm ${binding.shortName} gutter on ${settings.bindingSide} edge${
          settings.duplexMode !== "single" ? " (mirrored odd/even duplex)" : ""
        }.`
      : "Centered cleanly with balanced four-side safe print margins.",
  ];
  if (blankSet.size > 0) {
    adjustmentsSummary.push(`Stripped ${blankSet.size} accidental blank page(s) to save paper.`);
  }
  if (settings.includeBleedMarks) {
    adjustmentsSummary.push("Added 6 mm commercial press bleed apron with hairline trim marks.");
  }

  return {
    blob,
    fileName: `${stripExt(file.name)}_Prepress_${targetPaper.shortName.replace(/\s+/g, "")}.pdf`,
    mimeType: "application/pdf",
    adjustmentsSummary,
  };
}

async function autoFixDocxToPdf(file: File, settings: PrintSettings): Promise<AutoFixResult> {
  const mammoth = await import("mammoth");
  const arrayBuffer = await file.arrayBuffer();
  const rawResult = await mammoth.extractRawText({ arrayBuffer });
  const paragraphs = rawResult.value
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const outDoc = await PDFDocument.create();
  const fontRegular = await outDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await outDoc.embedFont(StandardFonts.HelveticaBold);

  const targetPaper = getPaperSpec(settings.paperSizeId);
  const targetDims = getOrientedDimensionsMm(targetPaper, settings.orientation);
  const printer = getPrinterSpec(settings.printerProfileId);
  const binding = getBindingSpec(settings.bindingId);

  const pageW = mmToPt(targetDims.widthMm);
  const pageH = mmToPt(targetDims.heightMm);

  let pageIndex = 1;
  const createSafePage = (pNum: number) => {
    const page = outDoc.addPage([pageW, pageH]);
    const zones = computePageZonesMm(settings, pNum);
    const leftPt = mmToPt(
      Math.max(15, zones.bindingEdge === "left" ? zones.bindingGutterMm + 6 : 15)
    );
    const rightPt = mmToPt(
      Math.max(15, zones.bindingEdge === "right" ? zones.bindingGutterMm + 6 : 15)
    );
    const topPt = mmToPt(Math.max(18, zones.hardware.top + 10));
    const bottomPt = mmToPt(Math.max(22, zones.hardware.bottom + 10));
    return { page, leftPt, rightPt, topPt, bottomPt };
  };

  let current = createSafePage(pageIndex);
  let cursorY = pageH - current.topPt;
  const sanitizeWinAnsi = (text: string) => text.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");

  for (let idx = 0; idx < paragraphs.length; idx++) {
    const cleanText = sanitizeWinAnsi(paragraphs[idx]);
    const isTitle = idx === 0;
    const font = isTitle ? fontBold : fontRegular;
    const fontSize = isTitle ? 14 : 10.5;
    const lineH = isTitle ? 20 : 15.5;
    const maxW = pageW - current.leftPt - current.rightPt;
    const words = cleanText.split(/\s+/);
    let line = "";

    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(test, fontSize) > maxW && line) {
        if (cursorY < current.bottomPt + 16) {
          pageIndex++;
          current = createSafePage(pageIndex);
          cursorY = pageH - current.topPt;
        }
        current.page.drawText(line, {
          x: current.leftPt,
          y: cursorY,
          size: fontSize,
          font,
          color: rgb(0.08, 0.12, 0.1),
        });
        cursorY -= lineH;
        line = word;
      } else {
        line = test;
      }
    }
    if (line) {
      if (cursorY < current.bottomPt + 16) {
        pageIndex++;
        current = createSafePage(pageIndex);
        cursorY = pageH - current.topPt;
      }
      current.page.drawText(line, {
        x: current.leftPt,
        y: cursorY,
        size: fontSize,
        font,
        color: rgb(0.08, 0.12, 0.1),
      });
      cursorY -= lineH + 7;
    }
  }

  const allPages = outDoc.getPages();
  const safeFooterY = mmToPt(Math.max(15, printer.hardwareMarginMm.bottom + 5));
  allPages.forEach((pg, idx) => {
    const label = `Page ${idx + 1} of ${allPages.length}`;
    const labelW = fontRegular.widthOfTextAtSize(label, 9);
    pg.drawText(label, {
      x: (pageW - labelW) / 2,
      y: safeFooterY,
      size: 9,
      font: fontRegular,
      color: rgb(0.32, 0.36, 0.34),
    });
  });

  const savedBytes = await outDoc.save();
  const blob = new Blob([new Uint8Array(savedBytes)], { type: "application/pdf" });

  return {
    blob,
    fileName: `${stripExt(file.name)}_Prepress_PrintReady.pdf`,
    mimeType: "application/pdf",
    adjustmentsSummary: [
      `Locked Word (.docx) into exact ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm) PDF.`,
      binding.visualType !== "none"
        ? `Applied ${settings.bindingMarginMm} mm ${binding.shortName} clearance.`
        : "Applied balanced four-side safe margins.",
      `Positioned page numbers at ${Math.max(15, printer.hardwareMarginMm.bottom + 5).toFixed(1)} mm clear of roller clip.`,
    ],
  };
}

async function autoFixPhoto(
  file: File,
  settings: PrintSettings,
  passportSheetMode?: boolean
): Promise<AutoFixResult> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not load photo for export."));
    el.src = url;
  });

  const targetPaper = getPaperSpec(settings.paperSizeId);
  const isPassport = settings.paperSizeId.startsWith("photo-passport");
  const isLandscape = img.naturalWidth > img.naturalHeight && !isPassport;
  const targetDims = getOrientedDimensionsMm(
    targetPaper,
    isLandscape ? "landscape" : settings.orientation
  );

  const targetDpi = 300;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  if (isPassport && passportSheetMode) {
    const sheetW = Math.round((152.4 / 25.4) * targetDpi);
    const sheetH = Math.round((101.6 / 25.4) * targetDpi);
    canvas.width = sheetW;
    canvas.height = sheetH;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sheetW, sheetH);

    const photoW = Math.round((targetDims.widthMm / 25.4) * targetDpi);
    const photoH = Math.round((targetDims.heightMm / 25.4) * targetDpi);
    const cols = targetDims.widthMm > 45 ? 3 : 4;
    const rows = 2;
    const gapX = Math.floor((sheetW - cols * photoW) / (cols + 1));
    const gapY = Math.floor((sheetH - rows * photoH) / (rows + 1));

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = gapX + c * (photoW + gapX);
        const dy = gapY + r * (photoH + gapY);
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const boxAspect = photoW / photoH;
        let sx = 0,
          sy = 0,
          sw = img.naturalWidth,
          sh = img.naturalHeight;
        if (imgAspect > boxAspect) {
          sw = img.naturalHeight * boxAspect;
          sx = (img.naturalWidth - sw) / 2;
        } else {
          sh = img.naturalWidth / boxAspect;
          sy = (img.naturalHeight - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, photoW, photoH);
        ctx.strokeStyle = "#cbd5c9";
        ctx.lineWidth = 2;
        ctx.strokeRect(dx, dy, photoW, photoH);
      }
    }

    URL.revokeObjectURL(url);
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.96)
    );
    return {
      blob,
      fileName: `${stripExt(file.name)}_PassportSheet_4x6_300DPI.jpg`,
      mimeType: "image/jpeg",
      adjustmentsSummary: [
        `Arranged ${cols * rows} copies of ${targetDims.widthMm} × ${targetDims.heightMm} mm onto one 4×6 in (300 DPI) lab sheet.`,
        "Added clean cutting guide hairlines for photo lab trimming.",
      ],
    };
  }

  let outW = Math.round((targetDims.widthMm / 25.4) * targetDpi);
  let outH = Math.round((targetDims.heightMm / 25.4) * targetDpi);
  const maxCanvasEdge = 4200;
  if (Math.max(outW, outH) > maxCanvasEdge) {
    const down = maxCanvasEdge / Math.max(outW, outH);
    outW = Math.round(outW * down);
    outH = Math.round(outH * down);
  }

  canvas.width = outW;
  canvas.height = outH;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outW, outH);
  if (settings.colorMode === "bw" || settings.grayscalePreview) {
    ctx.filter = "grayscale(100%)";
  }

  if (settings.photoFitMode === "fit-border") {
    const borderPx = Math.round((4 / 25.4) * targetDpi);
    const innerW = outW - borderPx * 2;
    const innerH = outH - borderPx * 2;
    const scale = Math.min(innerW / img.naturalWidth, innerH / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    ctx.drawImage(img, (outW - drawW) / 2, (outH - drawH) / 2, drawW, drawH);
  } else {
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const boxAspect = outW / outH;
    let sx = 0,
      sy = 0,
      sw = img.naturalWidth,
      sh = img.naturalHeight;
    if (imgAspect > boxAspect) {
      sw = img.naturalHeight * boxAspect;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / boxAspect;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
  }

  URL.revokeObjectURL(url);
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.96)
  );
  return {
    blob,
    fileName: `${stripExt(file.name)}_${targetPaper.shortName.replace(/\s+/g, "")}_300DPI.jpg`,
    mimeType: "image/jpeg",
    adjustmentsSummary: [
      `Exported 300 DPI print-ready JPEG sized to ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm).`,
      settings.photoFitMode === "fit-border"
        ? "Preserved 100% of frame inside a 4 mm archival white border."
        : "Precision centered crop matched to lab paper aspect ratio.",
    ],
  };
}
