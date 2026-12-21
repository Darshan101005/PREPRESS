import { PDFDocument, PDFFont, StandardFonts, cmyk, rgb } from "pdf-lib";
import {
  buildPrintShopInstructions,
  computePageZonesMm,
  getBindingSpec,
  getOrientedDimensionsMm,
  getPaperSpec,
  getPrinterSpec,
  mmToPt,
  parsePageRange,
  PrintSettings,
} from "./print-standards";
import { PreflightReport } from "./preflight-engine";
import { getSelectedPassportLayout } from "./print-validator";
import {
  DocxTableRow,
  DocxTextRun,
  parseDocxDocument,
  renderDocxToCanvases,
} from "./docx-layout";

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
  const color = cmyk(1, 1, 1, 1);
  const thickness = 0.35;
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
  options?: {
    passportSheetMode?: boolean;
    selectedFixPages?: number[] | "all";
    deletedPages?: number[];
  }
): Promise<AutoFixResult> {
  if (report.fileKind === "pdf") {
    return autoFixPdf(
      file,
      report,
      settings,
      options?.selectedFixPages ?? "all",
      options?.deletedPages ?? []
    );
  }
  if (report.fileKind === "docx") {
    return autoFixDocxToPdf(
      file,
      settings,
      options?.selectedFixPages ?? "all",
      options?.deletedPages ?? []
    );
  }
  if (settings.mode === "document") {
    return autoFixImageToDocumentPdf(file, settings);
  }
  return autoFixPhoto(file, settings, options?.passportSheetMode);
}

async function autoFixPdf(
  file: File,
  report: PreflightReport,
  settings: PrintSettings,
  selectedFixPages: number[] | "all",
  deletedPages: number[]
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
  const rangeList = parsePageRange(settings.pageRange, srcPages.length);
  const rangeSet = new Set(rangeList);
  const blankSet = new Set(settings.overlays.removeBlankPages ? report.blankPages : []);
  const deletedSet = new Set(deletedPages);
  const fixSet =
    selectedFixPages === "all" ? null : new Set(selectedFixPages);

  const keptIndices = srcPages
    .map((_, idx) => idx)
    .filter(
      (idx) =>
        rangeSet.has(idx + 1) && !blankSet.has(idx + 1) && !deletedSet.has(idx + 1)
    );

  if (keptIndices.length === 0) {
    throw new Error(
      "No pages remain after your page range and deletions. Clear the page range or restore a page first."
    );
  }

  const stampFont = settings.stampPageNumbers
    ? await outDoc.embedFont(StandardFonts.Helvetica)
    : null;

  let fixedCount = 0;
  let keptOriginalCount = 0;
  const appliedScalesPct: number[] = [];

  for (let i = 0; i < keptIndices.length; i++) {
    const srcIndex = keptIndices[i];
    const origPageNum = srcIndex + 1;
    const outPageNum = i + 1;
    const shouldFix = fixSet === null || fixSet.has(origPageNum);

    if (!shouldFix) {
      const [copied] = await outDoc.copyPages(srcDoc, [srcIndex]);
      outDoc.addPage(copied);
      keptOriginalCount++;
      continue;
    }

    fixedCount++;
    const [embedded] = await outDoc.embedPages([srcPages[srcIndex]]);
    const zones = computePageZonesMm(settings, outPageNum);
    const outPage = outDoc.addPage([trimW + bleedPt * 2, trimH + bleedPt * 2]);
    outPage.setMediaBox(0, 0, trimW + bleedPt * 2, trimH + bleedPt * 2);
    outPage.setTrimBox(bleedPt, bleedPt, trimW, trimH);
    if (settings.includeBleedMarks) {
      const innerBleedPt = mmToPt(3);
      outPage.setBleedBox(
        bleedPt - innerBleedPt,
        bleedPt - innerBleedPt,
        trimW + innerBleedPt * 2,
        trimH + innerBleedPt * 2
      );
    }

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
    appliedScalesPct.push(Math.round(scale * 100));
    const drawW = embedded.width * scale;
    const drawH = embedded.height * scale;

    const isEvenBack = settings.duplexMode !== "single" && outPageNum % 2 === 0;
    const nudgeX = mmToPt(
      settings.mirrorDuplexX && isEvenBack ? -settings.nudgeXMm : settings.nudgeXMm
    );
    const nudgeY = -mmToPt(settings.nudgeYMm);

    outPage.drawPage(embedded, {
      x: bleedPt + padLeft + (settings.centerInSafeFrame ? (safeW - drawW) / 2 : 0) + nudgeX,
      y: bleedPt + padBottom + (settings.centerInSafeFrame ? (safeH - drawH) / 2 : 0) + nudgeY,
      width: drawW,
      height: drawH,
    });

    if (stampFont) {
      const stampText = `${outPageNum} / ${keptIndices.length}`;
      const tw = stampFont.widthOfTextAtSize(stampText, 8.5);
      outPage.drawText(stampText, {
        x: bleedPt + (trimW - tw) / 2,
        y: bleedPt + mmToPt(Math.max(14, zones.hardware.bottom + 3)),
        size: 8.5,
        font: stampFont,
        color: rgb(0.32, 0.38, 0.35),
      });
    }

    if (settings.includeBleedMarks) {
      drawCropMarks(outPage, bleedPt, trimW, trimH);
    }
  }

  const savedBytes = await outDoc.save();
  const blob = new Blob([new Uint8Array(savedBytes)], { type: "application/pdf" });

  const minScalePct = appliedScalesPct.length > 0 ? Math.min(...appliedScalesPct) : 100;
  const maxScalePct = appliedScalesPct.length > 0 ? Math.max(...appliedScalesPct) : 100;
  const scaleLabel =
    minScalePct === 100 && maxScalePct === 100
      ? "Scale: 100% actual size preserved inside safe margins."
      : minScalePct === maxScalePct
        ? `Scale: Rescaled content to ${minScalePct}% to fit ${targetPaper.shortName} safe margins.`
        : `Scale: Rescaled pages between ${minScalePct}% and ${maxScalePct}% to fit ${targetPaper.shortName} safe margins.`;

  const adjustmentsSummary = [
    keptOriginalCount > 0
      ? `Auto-Fixed ${fixedCount} selected page(s) to ${targetPaper.shortName} and kept ${keptOriginalCount} page(s) untouched.`
      : `Standardized ${fixedCount} vector page(s) to ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm).`,
    scaleLabel,
    `Lifted content clear of ${printer.shortName} non-printable edges and bottom roller clip band.`,
    binding.visualType !== "none"
      ? `Protected ${settings.bindingMarginMm} mm ${binding.shortName} gutter on ${settings.bindingSide} edge${
          settings.duplexMode !== "single" ? " (mirrored odd/even duplex)" : ""
        }.`
      : "Centered cleanly with balanced four-side safe print margins.",
    settings.includeBleedMarks
      ? "Crop marks: Included (6 mm commercial press bleed apron + 3 mm BleedBox)."
      : "Crop marks: Not added (trim-only output).",
  ];
  if (deletedSet.size > 0) {
    adjustmentsSummary.push(`Removed ${deletedSet.size} user-deleted page(s).`);
  }
  if (blankSet.size > 0) {
    adjustmentsSummary.push(
      `Stripped ${blankSet.size} blank page(s) (${Array.from(blankSet).join(", ")}) to save paper${
        settings.duplexMode !== "single" ? " — verify front/back duplex pairings" : ""
      }.`
    );
  }

  return {
    blob,
    fileName: `${stripExt(file.name)}_Prepress_${targetPaper.shortName.replace(/\s+/g, "")}.pdf`,
    mimeType: "application/pdf",
    adjustmentsSummary,
  };
}

function parseHexToPdfRgb(hex?: string) {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return rgb(r, g, b);
}

function sanitizeWinAnsiText(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2022/g, "*")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
}

function wrapRunsForPdf(
  runs: DocxTextRun[],
  fontRegular: PDFFont,
  fontBold: PDFFont,
  fontSize: number,
  maxW: number
): { text: string; bold: boolean }[][] {
  const lines: { text: string; bold: boolean }[][] = [];
  let currentLine: { text: string; bold: boolean }[] = [];
  let currentW = 0;

  const pushLine = () => {
    lines.push(currentLine);
    currentLine = [];
    currentW = 0;
  };

  for (const run of runs) {
    if (run.text === "\n") {
      pushLine();
      continue;
    }
    const clean = sanitizeWinAnsiText(run.text);
    const bold = Boolean(run.bold);
    const font = bold ? fontBold : fontRegular;
    const tokens = clean.split(/(\s+)/).filter((t) => t.length > 0);

    for (const token of tokens) {
      const isSpace = /^\s+$/.test(token);
      if (isSpace && currentLine.length === 0) continue;

      const w = font.widthOfTextAtSize(token, fontSize);
      if (currentW + w <= maxW) {
        currentLine.push({ text: token, bold });
        currentW += w;
      } else if (w <= maxW) {
        if (currentLine.length > 0) pushLine();
        if (!isSpace) {
          currentLine.push({ text: token, bold });
          currentW = w;
        }
      } else {
        let chunk = "";
        for (const ch of token) {
          const next = chunk + ch;
          const nextW = font.widthOfTextAtSize(next, fontSize);
          if (currentW + nextW > maxW && (chunk.length > 0 || currentLine.length > 0)) {
            if (chunk.length > 0) currentLine.push({ text: chunk, bold });
            pushLine();
            chunk = ch;
          } else {
            chunk = next;
          }
        }
        if (chunk.length > 0) {
          currentLine.push({ text: chunk, bold });
          currentW += font.widthOfTextAtSize(chunk, fontSize);
        }
      }
    }
  }

  if (currentLine.length > 0 || lines.length === 0) {
    lines.push(currentLine);
  }
  return lines;
}

async function autoFixDocxToPdf(
  file: File,
  settings: PrintSettings,
  selectedFixPages: number[] | "all" = "all",
  deletedPages: number[] = []
): Promise<AutoFixResult> {
  const arrayBuffer = await file.arrayBuffer();
  const parsed = await parseDocxDocument(arrayBuffer);

  const targetPaper = getPaperSpec(settings.paperSizeId);
  const targetDims = getOrientedDimensionsMm(targetPaper, settings.orientation);
  const binding = getBindingSpec(settings.bindingId);

  const trimW = mmToPt(targetDims.widthMm);
  const trimH = mmToPt(targetDims.heightMm);
  const bleedPt = mmToPt(settings.includeBleedMarks ? 6 : 0);
  const pageW = trimW + bleedPt * 2;
  const pageH = trimH + bleedPt * 2;
  const fixSet = selectedFixPages === "all" ? null : new Set(selectedFixPages);

  try {
    const renderedPages = await renderDocxToCanvases(parsed, 5.5, 30, arrayBuffer);
    if (renderedPages.length > 0) {
      const rangeSet = new Set(parsePageRange(settings.pageRange, renderedPages.length));
      const deletedSet = new Set(deletedPages);
      const keptPages = renderedPages.filter(
        (rp) => rangeSet.has(rp.pageNumber) && !deletedSet.has(rp.pageNumber)
      );
      const pagesToExport = keptPages.length > 0 ? keptPages : renderedPages;

      const outDoc = await PDFDocument.create();
      const fontRegular = await outDoc.embedFont(StandardFonts.Helvetica);
      let fixedCount = 0;

      for (let idx = 0; idx < pagesToExport.length; idx++) {
        const rp = pagesToExport[idx];
        const outPageNum = idx + 1;
        const page = outDoc.addPage([pageW, pageH]);
        const zones = computePageZonesMm(settings, outPageNum);
        const shouldFixPage = fixSet === null || fixSet.has(rp.pageNumber);

        const jpgBlob = await new Promise<Blob>((resolve) =>
          rp.canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.95)
        );
        const jpgBytes = await jpgBlob.arrayBuffer();
        const embedded = await outDoc.embedJpg(jpgBytes);

        if (shouldFixPage) {
          fixedCount++;
          const padLeft = mmToPt(
            Math.max(
              zones.hardware.left + 2,
              zones.bindingEdge === "left" ? zones.bindingGutterMm + 3 : 0
            )
          );
          const padRight = mmToPt(
            Math.max(
              zones.hardware.right + 2,
              zones.bindingEdge === "right" ? zones.bindingGutterMm + 3 : 0
            )
          );
          const padTop = mmToPt(
            Math.max(
              zones.hardware.top + 2,
              zones.bindingEdge === "top" ? zones.bindingGutterMm + 3 : 0
            )
          );
          const padBottom = mmToPt(zones.hardware.bottom + 3);

          const safeW = Math.max(72, trimW - padLeft - padRight);
          const safeH = Math.max(72, trimH - padTop - padBottom);
          const scale = Math.min(safeW / embedded.width, safeH / embedded.height);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;

          const isEvenDuplex = settings.duplexMode !== "single" && outPageNum % 2 === 0;
          const nudgeXPt = mmToPt(
            isEvenDuplex && settings.mirrorDuplexX ? -settings.nudgeXMm : settings.nudgeXMm
          );
          const nudgeYPt = mmToPt(settings.nudgeYMm);

          page.drawImage(embedded, {
            x: bleedPt + padLeft + (safeW - drawW) / 2 + nudgeXPt,
            y: bleedPt + padBottom + (safeH - drawH) / 2 - nudgeYPt,
            width: drawW,
            height: drawH,
          });
        } else {
          const scale = Math.min(trimW / embedded.width, trimH / embedded.height);
          const drawW = embedded.width * scale;
          const drawH = embedded.height * scale;
          page.drawImage(embedded, {
            x: bleedPt + (trimW - drawW) / 2,
            y: bleedPt + (trimH - drawH) / 2,
            width: drawW,
            height: drawH,
          });
        }

        if (settings.includeBleedMarks) {
          drawCropMarks(page, bleedPt, trimW, trimH);
        }

        if (settings.stampPageNumbers) {
          const safeFooterMm = Math.max(8, zones.hardware.bottom + 3);
          const label = `Page ${outPageNum} of ${pagesToExport.length}`;
          const labelW = fontRegular.widthOfTextAtSize(label, 8.5);
          page.drawText(label, {
            x: bleedPt + (trimW - labelW) / 2,
            y: bleedPt + mmToPt(safeFooterMm),
            size: 8.5,
            font: fontRegular,
            color: rgb(0.32, 0.36, 0.34),
          });
        }
      }

      const savedBytes = await outDoc.save();
      const blob = new Blob([new Uint8Array(savedBytes)], { type: "application/pdf" });
      const summary: string[] = [
        `Locked genuine Word (.docx) styling, fonts, tables, and images into exact ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm) PDF across ${pagesToExport.length} page(s).`,
        fixSet !== null
          ? `Applied safe margin fixes to ${fixedCount} selected page(s) and kept ${pagesToExport.length - fixedCount} page(s) in original layout.`
          : binding.visualType !== "none"
            ? `Shifted pages safely clear of ${settings.bindingMarginMm} mm ${binding.shortName} clearance.`
            : "Centered cleanly inside four-side printer-safe margins.",
      ];
      if (deletedPages.length > 0) {
        summary.push(`Excluded ${deletedPages.length} deleted page(s) from exported PDF.`);
      }

      return {
        blob,
        fileName: `${stripExt(file.name)}_Prepress_PrintReady.pdf`,
        mimeType: "application/pdf",
        adjustmentsSummary: summary,
      };
    }
  } catch (err) {
    console.warn("Falling back to vector DOCX PDF export:", err);
  }

  const fullDoc = await PDFDocument.create();
  const fontRegular = await fullDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await fullDoc.embedFont(StandardFonts.HelveticaBold);

  let pageIndex = 1;
  const createSafePage = (pNum: number) => {
    const page = fullDoc.addPage([pageW, pageH]);
    const zones = computePageZonesMm(settings, pNum);
    const isEvenDuplex = settings.duplexMode !== "single" && pNum % 2 === 0;
    const nudgeXPt = mmToPt(
      isEvenDuplex && settings.mirrorDuplexX ? -settings.nudgeXMm : settings.nudgeXMm
    );
    const nudgeYPt = mmToPt(settings.nudgeYMm);

    const leftPt =
      bleedPt +
      mmToPt(
        Math.max(
          zones.hardware.left + 6,
          zones.bindingEdge === "left" ? zones.bindingGutterMm + 6 : 15
        )
      ) +
      nudgeXPt;
    const rightPt =
      bleedPt +
      mmToPt(
        Math.max(
          zones.hardware.right + 6,
          zones.bindingEdge === "right" ? zones.bindingGutterMm + 6 : 15
        )
      ) -
      nudgeXPt;
    const topPt =
      bleedPt +
      mmToPt(
        Math.max(
          zones.hardware.top + 8,
          zones.bindingEdge === "top" ? zones.bindingGutterMm + 6 : 18
        )
      ) +
      nudgeYPt;
    const bottomPt = bleedPt + mmToPt(Math.max(zones.hardware.bottom + 8, 20)) - nudgeYPt;

    if (settings.includeBleedMarks) {
      drawCropMarks(page, bleedPt, trimW, trimH);
    }

    return { page, zones, leftPt, rightPt, topPt, bottomPt };
  };

  let current = createSafePage(pageIndex);
  let cursorY = pageH - current.topPt;

  const ensureSpace = (neededPt: number) => {
    if (cursorY - neededPt < current.bottomPt) {
      pageIndex++;
      current = createSafePage(pageIndex);
      cursorY = pageH - current.topPt;
    }
  };

  const drawWrappedLine = (
    segments: { text: string; bold: boolean }[],
    startX: number,
    baselineY: number,
    fontSize: number,
    color = rgb(0.11, 0.16, 0.14)
  ) => {
    let x = startX;
    for (const seg of segments) {
      const f = seg.bold ? fontBold : fontRegular;
      current.page.drawText(seg.text, {
        x,
        y: baselineY,
        size: fontSize,
        font: f,
        color,
      });
      x += f.widthOfTextAtSize(seg.text, fontSize);
    }
  };

  const tableFontSize = 9.2;
  const tableLineH = 12.6;
  const cellPadX = 6;
  const cellPadY = 5;

  const drawPdfTableRow = (
    row: DocxTableRow,
    colWidthsPt: number[],
    hasBorders: boolean,
    isAltRow: boolean
  ) => {
    let colCursor = 0;
    let xCursor = current.leftPt;
    let maxRowH = tableLineH + cellPadY * 2;
    const cellLayouts: {
      x: number;
      w: number;
      lines: { text: string; bold: boolean }[][];
      isHeader: boolean;
      bgHex?: string;
    }[] = [];

    for (const cell of row.cells) {
      const span = Math.max(1, cell.colSpan);
      let cellW = 0;
      for (let s = 0; s < span; s++) {
        cellW += colWidthsPt[Math.min(colWidthsPt.length - 1, colCursor + s)] ?? 60;
      }
      const lines = wrapRunsForPdf(
        cell.runs,
        fontRegular,
        fontBold,
        tableFontSize,
        Math.max(24, cellW - cellPadX * 2)
      );
      const cellH = lines.length * tableLineH + cellPadY * 2;
      if (cellH > maxRowH) maxRowH = cellH;
      cellLayouts.push({
        x: xCursor,
        w: cellW,
        lines,
        isHeader: row.isHeaderRow || cell.isHeader,
        bgHex: cell.bgHex,
      });
      xCursor += cellW;
      colCursor += span;
    }

    const rowBottomY = cursorY - maxRowH;
    for (const layout of cellLayouts) {
      const customFill = parseHexToPdfRgb(layout.bgHex);
      const fillColor = customFill ?? rgb(1, 1, 1);

      current.page.drawRectangle({
        x: layout.x,
        y: rowBottomY,
        width: layout.w,
        height: maxRowH,
        color: fillColor,
        borderColor: hasBorders ? rgb(0.2, 0.24, 0.28) : undefined,
        borderWidth: hasBorders ? 0.55 : 0,
      });

      let textY = cursorY - cellPadY - tableFontSize * 0.85;
      for (const line of layout.lines) {
        drawWrappedLine(
          line,
          layout.x + cellPadX,
          textY,
          tableFontSize,
          layout.isHeader ? rgb(0.06, 0.09, 0.14) : rgb(0.12, 0.16, 0.22)
        );
        textY -= tableLineH;
      }
    }

    cursorY = rowBottomY;
  };

  const measurePdfTableRowHeight = (row: DocxTableRow, colWidthsPt: number[]) => {
    let colCursor = 0;
    let maxRowH = tableLineH + cellPadY * 2;
    for (const cell of row.cells) {
      const span = Math.max(1, cell.colSpan);
      let cellW = 0;
      for (let s = 0; s < span; s++) {
        cellW += colWidthsPt[Math.min(colWidthsPt.length - 1, colCursor + s)] ?? 60;
      }
      const lines = wrapRunsForPdf(
        cell.runs,
        fontRegular,
        fontBold,
        tableFontSize,
        Math.max(24, cellW - cellPadX * 2)
      );
      const cellH = lines.length * tableLineH + cellPadY * 2;
      if (cellH > maxRowH) maxRowH = cellH;
      colCursor += span;
    }
    return maxRowH;
  };

  for (const block of parsed.blocks) {
    const usableW = Math.max(120, pageW - current.leftPt - current.rightPt);

    if (block.type === "heading") {
      const hSize =
        block.level === 1 ? 15 : block.level === 2 ? 12.8 : block.level === 3 ? 11.2 : 10.5;
      const hLineH = hSize * 1.38;
      const lines = wrapRunsForPdf(block.runs, fontBold, fontBold, hSize, usableW);
      if (cursorY < pageH - current.topPt - 4) cursorY -= block.level === 1 ? 8 : 6;
      ensureSpace(hLineH * Math.min(2, lines.length) + 4);

      for (const line of lines) {
        ensureSpace(hLineH);
        drawWrappedLine(line, current.leftPt, cursorY - hSize * 0.85, hSize, rgb(0.06, 0.09, 0.14));
        cursorY -= hLineH;
      }
      cursorY -= 4;
      continue;
    }

    if (block.type === "paragraph") {
      const bodySize = 10;
      const bodyLineH = 14.2;
      const indentPt = (block.indentLevel ?? 0) * 14;
      const markerGapPt = block.listMarker ? 12 : 0;
      const textX = current.leftPt + indentPt + markerGapPt;
      const availW = Math.max(80, usableW - indentPt - markerGapPt);
      const lines = wrapRunsForPdf(block.runs, fontRegular, fontBold, bodySize, availW);

      for (let i = 0; i < lines.length; i++) {
        ensureSpace(bodyLineH);
        const baselineY = cursorY - bodySize * 0.85;
        if (i === 0 && block.listMarker) {
          current.page.drawText(sanitizeWinAnsiText(block.listMarker), {
            x: current.leftPt + indentPt,
            y: baselineY,
            size: bodySize,
            font: fontBold,
            color: rgb(0.2, 0.25, 0.3),
          });
        }
        drawWrappedLine(lines[i], textX, baselineY, bodySize);
        cursorY -= bodyLineH;
      }
      cursorY -= block.listMarker ? 3 : 6;
      continue;
    }

    if (block.type === "table") {
      const colWidthsPt = block.colWidthRatios.map((r) => r * usableW);
      const headerRow = block.rows[0]?.isHeaderRow ? block.rows[0] : null;
      if (cursorY < pageH - current.topPt - 4) cursorY -= 4;

      let bodyIdx = 0;
      for (let rIdx = 0; rIdx < block.rows.length; rIdx++) {
        const row = block.rows[rIdx];
        const rowH = measurePdfTableRowHeight(row, colWidthsPt);
        if (cursorY - rowH < current.bottomPt && cursorY < pageH - current.topPt - 8) {
          pageIndex++;
          current = createSafePage(pageIndex);
          cursorY = pageH - current.topPt;
          if (headerRow && rIdx > 0) {
            drawPdfTableRow(headerRow, colWidthsPt, block.hasBorders, false);
          }
        }
        drawPdfTableRow(row, colWidthsPt, block.hasBorders, !row.isHeaderRow && bodyIdx % 2 === 1);
        if (!row.isHeaderRow) bodyIdx++;
      }
      cursorY -= 8;
      continue;
    }

    if (block.type === "image") {
      try {
        const res = await fetch(block.dataUrl);
        const imgBytes = await res.arrayBuffer();
        const embedded = block.dataUrl.includes("image/png")
          ? await fullDoc.embedPng(imgBytes)
          : await fullDoc.embedJpg(imgBytes);
        const maxH = (pageH - current.topPt - current.bottomPt) * 0.55;
        const scale = Math.min(1, usableW / embedded.width, maxH / embedded.height);
        const drawW = embedded.width * scale;
        const drawH = embedded.height * scale;
        ensureSpace(drawH + 8);
        current.page.drawImage(embedded, {
          x: current.leftPt,
          y: cursorY - drawH,
          width: drawW,
          height: drawH,
        });
        cursorY -= drawH + 8;
      } catch {
      }
      continue;
    }

    if (block.type === "hr") {
      ensureSpace(10);
      current.page.drawLine({
        start: { x: current.leftPt, y: cursorY - 4 },
        end: { x: current.leftPt + usableW, y: cursorY - 4 },
        thickness: 0.6,
        color: rgb(0.8, 0.84, 0.88),
      });
      cursorY -= 10;
    }
  }

  const totalGenerated = fullDoc.getPageCount();
  const rangeSet = new Set(parsePageRange(settings.pageRange, totalGenerated));
  const deletedSet = new Set(deletedPages);
  const keptIndices = Array.from({ length: totalGenerated }, (_, i) => i).filter(
    (i) => rangeSet.has(i + 1) && !deletedSet.has(i + 1)
  );

  const outDoc =
    keptIndices.length > 0 && keptIndices.length < totalGenerated
      ? await PDFDocument.create()
      : fullDoc;

  if (outDoc !== fullDoc) {
    const copied = await outDoc.copyPages(fullDoc, keptIndices);
    copied.forEach((pg) => outDoc.addPage(pg));
  }

  const outFont = outDoc === fullDoc ? fontRegular : await outDoc.embedFont(StandardFonts.Helvetica);
  const finalPages = outDoc.getPages();
  const zonesFooter = computePageZonesMm(settings, 1);
  const safeFooterMm = Math.max(14, zonesFooter.hardware.bottom + 4.5);

  if (settings.stampPageNumbers || parsed.hasPageNumberField) {
    const safeFooterY = bleedPt + mmToPt(safeFooterMm);
    finalPages.forEach((pg, idx) => {
      const label = `Page ${idx + 1} of ${finalPages.length}`;
      const labelW = outFont.widthOfTextAtSize(label, 8.5);
      pg.drawText(label, {
        x: bleedPt + (trimW - labelW) / 2,
        y: safeFooterY,
        size: 8.5,
        font: outFont,
        color: rgb(0.35, 0.4, 0.38),
      });
    });
  }

  const savedBytes = await outDoc.save();
  const blob = new Blob([new Uint8Array(savedBytes)], { type: "application/pdf" });
  const tableCount = parsed.blocks.filter((b) => b.type === "table").length;

  return {
    blob,
    fileName: `${stripExt(file.name)}_Prepress_PrintReady.pdf`,
    mimeType: "application/pdf",
    adjustmentsSummary: [
      `Locked Word (.docx) into exact ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm) PDF across ${finalPages.length} page(s).`,
      tableCount > 0
        ? `Preserved ${tableCount} structured Word table(s) with vector cell borders, shaded headers, and wrapped columns.`
        : "Preserved headings, lists, and clean typography.",
      binding.visualType !== "none"
        ? `Applied ${settings.bindingMarginMm} mm ${binding.shortName} clearance.`
        : "Applied balanced four-side safe margins clear of printer roller grip.",
    ],
  };
}

async function autoFixImageToDocumentPdf(
  file: File,
  settings: PrintSettings
): Promise<AutoFixResult> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not load image for PDF export."));
    el.src = url;
  });

  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext("2d")!;
  if (settings.colorMode === "bw" || settings.grayscalePreview) {
    ctx.filter = "grayscale(100%)";
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(url);

  const jpgBlob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.95)
  );
  const jpgBytes = await jpgBlob.arrayBuffer();

  const targetPaper = getPaperSpec(settings.paperSizeId);
  const targetDims = getOrientedDimensionsMm(targetPaper, settings.orientation);
  const printer = getPrinterSpec(settings.printerProfileId);
  const zones = computePageZonesMm(settings, 1);

  const outDoc = await PDFDocument.create();
  const trimW = mmToPt(targetDims.widthMm);
  const trimH = mmToPt(targetDims.heightMm);
  const bleedPt = mmToPt(settings.includeBleedMarks ? 6 : 0);
  const outPage = outDoc.addPage([trimW + bleedPt * 2, trimH + bleedPt * 2]);
  const embeddedImg = await outDoc.embedJpg(jpgBytes);

  const padLeft = mmToPt(zones.hardware.left + 3);
  const padRight = mmToPt(zones.hardware.right + 3);
  const padTop = mmToPt(zones.hardware.top + 3);
  const padBottom = mmToPt(zones.hardware.bottom + 3.5);
  const safeW = Math.max(72, trimW - padLeft - padRight);
  const safeH = Math.max(72, trimH - padTop - padBottom);

  const scale = Math.min(safeW / embeddedImg.width, safeH / embeddedImg.height);
  const drawW = embeddedImg.width * scale;
  const drawH = embeddedImg.height * scale;

  outPage.drawImage(embeddedImg, {
    x: bleedPt + padLeft + (safeW - drawW) / 2 + mmToPt(settings.nudgeXMm),
    y: bleedPt + padBottom + (safeH - drawH) / 2 - mmToPt(settings.nudgeYMm),
    width: drawW,
    height: drawH,
  });

  if (settings.includeBleedMarks) {
    drawCropMarks(outPage, bleedPt, trimW, trimH);
  }

  const savedBytes = await outDoc.save();
  const blob = new Blob([new Uint8Array(savedBytes)], { type: "application/pdf" });
  return {
    blob,
    fileName: `${stripExt(file.name)}_PrintReady_${targetPaper.shortName.replace(/\s+/g, "")}.pdf`,
    mimeType: "application/pdf",
    adjustmentsSummary: [
      `Embedded your image onto a print-ready ${targetPaper.shortName} PDF (${targetDims.widthMm} × ${targetDims.heightMm} mm).`,
      `Cleared ${printer.shortName} non-printable edges and bottom roller zone cleanly.`,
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
  const targetDims = getOrientedDimensionsMm(
    targetPaper,
    isPassport ? "portrait" : settings.orientation
  );

  const requestedDpi = Math.max(72, Math.min(1200, settings.photoTargetDpi || 300));
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;

  const filterParts: string[] = [];
  if (settings.photoBrightness !== 100) filterParts.push(`brightness(${settings.photoBrightness}%)`);
  if (settings.photoContrast !== 100) filterParts.push(`contrast(${settings.photoContrast}%)`);
  if (settings.photoFilter === "warm") filterParts.push("sepia(18%) saturate(112%)");
  if (
    settings.photoFilter === "bw-studio" ||
    settings.colorMode === "bw" ||
    settings.grayscalePreview
  ) {
    filterParts.push("grayscale(100%)");
  }
  const activeFilter = filterParts.length > 0 ? filterParts.join(" ") : "none";

  if (isPassport && passportSheetMode) {
    const layout = getSelectedPassportLayout(settings.paperSizeId, settings.passportSheetId);
    const sheetMaxInches = Math.max(layout.sheetWidthMm, layout.sheetHeightMm) / 25.4;
    const sheetDpi = Math.min(requestedDpi, Math.floor(8192 / Math.max(1, sheetMaxInches)));

    const sheetW = Math.round((layout.sheetWidthMm / 25.4) * sheetDpi);
    const sheetH = Math.round((layout.sheetHeightMm / 25.4) * sheetDpi);
    canvas.width = sheetW;
    canvas.height = sheetH;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sheetW, sheetH);

    const photoW = Math.round((targetDims.widthMm / 25.4) * sheetDpi);
    const photoH = Math.round((targetDims.heightMm / 25.4) * sheetDpi);
    const gapX = Math.round((layout.gapXMm / 25.4) * sheetDpi);
    const gapY = Math.round((layout.gapYMm / 25.4) * sheetDpi);

    const gridW = layout.cols * photoW + (layout.cols - 1) * gapX;
    const startX = Math.max(0, Math.round((sheetW - gridW) / 2));
    const startY = Math.round((layout.marginTopMm / 25.4) * sheetDpi);

    const imgAspect = img.naturalWidth / img.naturalHeight;
    const boxAspect = photoW / photoH;
    let sx = 0,
      sy = 0,
      sw = img.naturalWidth,
      sh = img.naturalHeight;
    if (imgAspect > boxAspect) {
      sw = img.naturalHeight * boxAspect;
      sx = (img.naturalWidth - sw) * (settings.photoPanX / 100);
    } else {
      sh = img.naturalWidth / boxAspect;
      sy = (img.naturalHeight - sh) * (settings.photoPanY / 100);
    }

    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const dx = startX + c * (photoW + gapX);
        const dy = startY + r * (photoH + gapY);
        ctx.save();
        ctx.filter = activeFilter;
        ctx.drawImage(img, sx, sy, sw, sh, dx, dy, photoW, photoH);
        ctx.restore();
        ctx.strokeStyle = "#cbd5c9";
        ctx.lineWidth = Math.max(1, Math.round(sheetDpi / 180));
        ctx.strokeRect(dx, dy, photoW, photoH);
      }
    }

    URL.revokeObjectURL(url);
    const blob = await new Promise<Blob>((resolve) =>
      canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.96)
    );
    return {
      blob,
      fileName: `${stripExt(file.name)}_Passport_${layout.copies}Up_${layout.sheetId.toUpperCase()}_${sheetDpi}DPI.jpg`,
      mimeType: "image/jpeg",
      adjustmentsSummary: [
        `Arranged ${layout.copies} copies (${layout.cols}×${layout.rows}) of ${targetDims.widthMm} × ${targetDims.heightMm} mm onto one ${layout.sheetShortName} sheet at ${sheetDpi} DPI.`,
        "Print at 100% Actual Size (never Fit to Page) to keep official passport dimensions exact.",
      ],
    };
  }

  const maxDimInches = Math.max(targetDims.widthMm, targetDims.heightMm) / 25.4;
  const targetDpi = Math.min(requestedDpi, Math.floor(8192 / Math.max(1, maxDimInches)));

  let outW = Math.round((targetDims.widthMm / 25.4) * targetDpi);
  let outH = Math.round((targetDims.heightMm / 25.4) * targetDpi);
  const maxCanvasEdge = 8192;
  if (Math.max(outW, outH) > maxCanvasEdge) {
    const down = maxCanvasEdge / Math.max(outW, outH);
    outW = Math.round(outW * down);
    outH = Math.round(outH * down);
  }

  canvas.width = outW;
  canvas.height = outH;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outW, outH);
  ctx.filter = activeFilter;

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
      sx = (img.naturalWidth - sw) * (settings.photoPanX / 100);
    } else {
      sh = img.naturalWidth / boxAspect;
      sy = (img.naturalHeight - sh) * (settings.photoPanY / 100);
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
  }

  URL.revokeObjectURL(url);
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.96)
  );
  return {
    blob,
    fileName: `${stripExt(file.name)}_${targetPaper.shortName.replace(/\s+/g, "")}_${targetDpi}DPI.jpg`,
    mimeType: "image/jpeg",
    adjustmentsSummary: [
      `Exported ${targetDpi} DPI print-ready JPEG (${outW} × ${outH} px) sized to ${targetPaper.shortName} (${targetDims.widthMm} × ${targetDims.heightMm} mm).`,
      settings.photoFitMode === "fit-border"
        ? "Preserved 100% of frame inside a 4 mm archival white border."
        : "Framed borderless with your selected Crop Pan and Photo Lab color finish.",
    ],
  };
}
