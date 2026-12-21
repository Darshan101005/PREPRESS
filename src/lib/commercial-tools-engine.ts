import { PDFDocument, PDFName, StandardFonts, cmyk, rgb } from "pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { mmToPt } from "./print-standards";
import {
  CmykProfileId,
  convertCanvasToDeviceCmykBytes,
  convertCanvasToDeviceGrayBytes,
} from "./cmyk-engine";

export type BleedMethod = "mirror" | "edge-stretch" | "vector-scale";

export interface BookSpineInput {
  bindingType: "paperback" | "hardcover";
  pageCount: number;
  trimWidthMm: number;
  trimHeightMm: number;
  caliperMmPerSheet: number;
  bleedMm: number;
  boardThicknessMm: number;
  boardOverhangMm: number;
  hingeGrooveMm: number;
  wrapTurnInMm: number;
  coverAllowanceMm: number;
}

export interface BookSpineResult {
  sheetCount: number;
  textBlockMm: number;
  spineWidthMm: number;
  fullCoverWidthMm: number;
  fullCoverHeightMm: number;
  spineTextSafe: boolean;
  spineSafeWidthMm: number;
  warning: string | null;
}

export interface PaperCaliperPreset {
  id: string;
  label: string;
  caliperMm: number;
  note: string;
}

export const PAPER_CALIPER_PRESETS: PaperCaliperPreset[] = [
  { id: "70-uncoated", label: "70 gsm Uncoated", caliperMm: 0.09, note: "Lightweight textbooks" },
  { id: "80-offset", label: "80 gsm Standard Offset", caliperMm: 0.105, note: "Everyday reports & paperbacks" },
  { id: "80-cream-bulky", label: "80 gsm Cream Novel", caliperMm: 0.132, note: "Fiction & trade paperbacks" },
  { id: "100-uncoated", label: "100 gsm Uncoated", caliperMm: 0.128, note: "Academic theses & manuals" },
  { id: "130-silk", label: "130 gsm Gloss / Silk Coated", caliperMm: 0.118, note: "Brochures, catalogs & art books" },
  { id: "170-heavy-silk", label: "170 gsm Heavy Coated", caliperMm: 0.16, note: "Premium photo books & portfolios" },
  { id: "kdp-white", label: "Amazon KDP White", caliperMm: 0.1144, note: "0.0572 mm/page exact KDP spec" },
  { id: "kdp-cream", label: "Amazon KDP Cream", caliperMm: 0.127, note: "0.0635 mm/page exact KDP spec" },
];

export function calculateBookSpine(input: BookSpineInput): BookSpineResult {
  const pages = Math.max(4, Math.round(input.pageCount));
  const sheetCount = Math.ceil(pages / 2);
  const textBlockMm = Number((sheetCount * input.caliperMmPerSheet).toFixed(2));

  if (input.bindingType === "hardcover") {
    const spineWidthMm = Number(
      (textBlockMm + input.boardThicknessMm * 2 + 2.0).toFixed(2)
    );
    const boardW = input.trimWidthMm + input.boardOverhangMm;
    const boardH = input.trimHeightMm + input.boardOverhangMm * 2;
    const fullCoverWidthMm = Number(
      (
        input.wrapTurnInMm * 2 +
        boardW * 2 +
        input.hingeGrooveMm * 2 +
        spineWidthMm
      ).toFixed(2)
    );
    const fullCoverHeightMm = Number((input.wrapTurnInMm * 2 + boardH).toFixed(2));
    const spineSafeWidthMm = Math.max(0, Number((spineWidthMm - 4).toFixed(1)));
    const spineTextSafe = spineWidthMm >= 8;
    return {
      sheetCount,
      textBlockMm,
      spineWidthMm,
      fullCoverWidthMm,
      fullCoverHeightMm,
      spineTextSafe,
      spineSafeWidthMm,
      warning: !spineTextSafe
        ? "Hardcover spine is narrower than 8 mm. Omit spine typography to avoid misalignment."
        : null,
    };
  }

  const spineWidthMm = Number((textBlockMm + input.coverAllowanceMm).toFixed(2));
  const fullCoverWidthMm = Number(
    (input.bleedMm * 2 + input.trimWidthMm * 2 + spineWidthMm).toFixed(2)
  );
  const fullCoverHeightMm = Number((input.bleedMm * 2 + input.trimHeightMm).toFixed(2));
  const spineSafeWidthMm = Math.max(0, Number((spineWidthMm - 3.2).toFixed(1)));
  const spineTextSafe = spineWidthMm >= 5 && pages >= 76;

  return {
    sheetCount,
    textBlockMm,
    spineWidthMm,
    fullCoverWidthMm,
    fullCoverHeightMm,
    spineTextSafe,
    spineSafeWidthMm,
    warning: !spineTextSafe
      ? "Spine is under 5 mm (or under 76 pages). Most presses advise leaving spine text blank."
      : null,
  };
}

export async function generateBookCoverTemplatePdf(
  input: BookSpineInput,
  result: BookSpineResult
): Promise<Blob> {
  const doc = await PDFDocument.create();
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  const slugMm = 10;
  const fullW = mmToPt(result.fullCoverWidthMm);
  const fullH = mmToPt(result.fullCoverHeightMm);
  const slugPt = mmToPt(slugMm);
  const bleedPt = mmToPt(
    input.bindingType === "hardcover" ? input.wrapTurnInMm : input.bleedMm
  );

  const page = doc.addPage([fullW + slugPt * 2, fullH + slugPt * 2]);
  page.setMediaBox(0, 0, fullW + slugPt * 2, fullH + slugPt * 2);
  page.setBleedBox(slugPt, slugPt, fullW, fullH);
  page.setTrimBox(slugPt + bleedPt, slugPt + bleedPt, fullW - bleedPt * 2, fullH - bleedPt * 2);

  page.drawRectangle({
    x: slugPt,
    y: slugPt,
    width: fullW,
    height: fullH,
    color: cmyk(0.03, 0, 0.03, 0),
    borderColor: cmyk(0, 0.85, 0.9, 0),
    borderWidth: 0.75,
  });

  const trimX = slugPt + bleedPt;
  const trimY = slugPt + bleedPt;
  const trimTotalW = fullW - bleedPt * 2;
  const trimTotalH = fullH - bleedPt * 2;

  page.drawRectangle({
    x: trimX,
    y: trimY,
    width: trimTotalW,
    height: trimTotalH,
    color: cmyk(0, 0, 0, 0),
    borderColor: cmyk(0, 0, 0, 1),
    borderWidth: 0.8,
  });

  const spineW = mmToPt(result.spineWidthMm);
  const spineX = slugPt + (fullW - spineW) / 2;

  page.drawRectangle({
    x: spineX,
    y: trimY,
    width: spineW,
    height: trimTotalH,
    color: cmyk(0.08, 0.02, 0.08, 0),
    borderColor: cmyk(0.75, 0, 0.75, 0),
    borderWidth: 0.7,
    borderDashArray: [4, 3],
  });

  const safePt = mmToPt(5);
  const backW = spineX - trimX;
  const frontX = spineX + spineW;
  const frontW = trimX + trimTotalW - frontX;

  page.drawRectangle({
    x: trimX + safePt,
    y: trimY + safePt,
    width: Math.max(10, backW - safePt * 2),
    height: Math.max(10, trimTotalH - safePt * 2),
    borderColor: cmyk(0.85, 0, 0.7, 0),
    borderWidth: 0.5,
    borderDashArray: [3, 3],
  });

  page.drawRectangle({
    x: frontX + safePt,
    y: trimY + safePt,
    width: Math.max(10, frontW - safePt * 2),
    height: Math.max(10, trimTotalH - safePt * 2),
    borderColor: cmyk(0.85, 0, 0.7, 0),
    borderWidth: 0.5,
    borderDashArray: [3, 3],
  });

  const barcodeW = mmToPt(50.8);
  const barcodeH = mmToPt(30.5);
  const barcodeX = spineX - mmToPt(12) - barcodeW;
  const barcodeY = trimY + mmToPt(12);
  if (barcodeX > trimX + safePt) {
    page.drawRectangle({
      x: barcodeX,
      y: barcodeY,
      width: barcodeW,
      height: barcodeH,
      color: cmyk(0, 0, 0, 0.05),
      borderColor: cmyk(0, 0, 0, 1),
      borderWidth: 0.6,
    });
    page.drawText("ISBN BARCODE (100% K)", {
      x: barcodeX + 8,
      y: barcodeY + barcodeH / 2 - 3,
      size: 7.5,
      font: fontBold,
      color: cmyk(0, 0, 0, 1),
    });
  }

  page.drawText("BACK COVER", {
    x: trimX + backW / 2 - 38,
    y: trimY + trimTotalH / 2 + 6,
    size: 12,
    font: fontBold,
    color: cmyk(0, 0, 0, 0.85),
  });
  page.drawText(`${input.trimWidthMm} x ${input.trimHeightMm} mm`, {
    x: trimX + backW / 2 - 38,
    y: trimY + trimTotalH / 2 - 10,
    size: 9,
    font: fontReg,
    color: cmyk(0, 0, 0, 0.6),
  });

  page.drawText("FRONT COVER", {
    x: frontX + frontW / 2 - 42,
    y: trimY + trimTotalH / 2 + 6,
    size: 12,
    font: fontBold,
    color: cmyk(0, 0, 0, 0.85),
  });
  page.drawText(`${input.trimWidthMm} x ${input.trimHeightMm} mm`, {
    x: frontX + frontW / 2 - 38,
    y: trimY + trimTotalH / 2 - 10,
    size: 9,
    font: fontReg,
    color: cmyk(0, 0, 0, 0.6),
  });

  page.drawText(
    `PREPRESS 1:1 COVER TEMPLATE  |  ${input.bindingType.toUpperCase()}  |  FULL: ${result.fullCoverWidthMm} x ${result.fullCoverHeightMm} mm  |  SPINE: ${result.spineWidthMm} mm  |  ${input.pageCount} PAGES`,
    {
      x: slugPt,
      y: slugPt - 14,
      size: 7.5,
      font: fontBold,
      color: cmyk(0, 0, 0, 1),
    }
  );

  const saved = await doc.save();
  return new Blob([new Uint8Array(saved)], { type: "application/pdf" });
}

export async function generateBleedAndCropMarksPdf(
  file: File,
  options: {
    bleedMm: number;
    method: BleedMethod;
    includeRegistrationMarks: boolean;
  }
): Promise<{ blob: Blob; pageCount: number; summary: string[] }> {
  const bytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const outDoc = await PDFDocument.create();
  const srcPages = srcDoc.getPages();

  const bleedPt = mmToPt(options.bleedMm);
  const markOffsetPt = mmToPt(1.5);
  const markLenPt = mmToPt(4.5);
  const slugPt = bleedPt + mmToPt(7);

  let pdfjsDoc: PDFDocumentProxy | null = null;

  if (options.method !== "vector-scale") {
    const pdfjs = await import("pdfjs-dist");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.js`;
    try {
      pdfjsDoc = await pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) }).promise;
    } catch {
      const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs");
      (globalThis as unknown as { pdfjsWorker?: unknown }).pdfjsWorker = workerMod;
      pdfjsDoc = await pdfjs.getDocument({ data: new Uint8Array(bytes.slice(0)) }).promise;
    }
  }

  for (let i = 0; i < srcPages.length; i++) {
    const sp = srcPages[i];
    const { width: trimW, height: trimH } = sp.getSize();
    const mediaW = trimW + slugPt * 2;
    const mediaH = trimH + slugPt * 2;

    const outPage = outDoc.addPage([mediaW, mediaH]);
    outPage.setMediaBox(0, 0, mediaW, mediaH);
    outPage.setBleedBox(
      slugPt - bleedPt,
      slugPt - bleedPt,
      trimW + bleedPt * 2,
      trimH + bleedPt * 2
    );
    outPage.setTrimBox(slugPt, slugPt, trimW, trimH);
    outPage.setCropBox(0, 0, mediaW, mediaH);

    const [embedded] = await outDoc.embedPages([sp]);

    if (options.method === "vector-scale") {
      const scaleX = (trimW + bleedPt * 2) / trimW;
      const scaleY = (trimH + bleedPt * 2) / trimH;
      const scale = Math.max(scaleX, scaleY);
      const drawW = trimW * scale;
      const drawH = trimH * scale;
      outPage.drawPage(embedded, {
        x: slugPt + (trimW - drawW) / 2,
        y: slugPt + (trimH - drawH) / 2,
        xScale: scale,
        yScale: scale,
      });
    } else if (pdfjsDoc) {
      const pg = await pdfjsDoc.getPage(i + 1);
      const vp1 = pg.getViewport({ scale: 1 });
      const renderScale = Math.min(2.0, 1400 / Math.max(vp1.width, vp1.height));
      const vp = pg.getViewport({ scale: renderScale });

      const srcCanvas = document.createElement("canvas");
      srcCanvas.width = Math.round(vp.width);
      srcCanvas.height = Math.round(vp.height);
      const sctx = srcCanvas.getContext("2d")!;
      sctx.fillStyle = "#ffffff";
      sctx.fillRect(0, 0, srcCanvas.width, srcCanvas.height);
      await pg.render({ canvasContext: sctx, viewport: vp, canvas: srcCanvas }).promise;

      const bleedPx = Math.max(4, Math.round((bleedPt / trimW) * srcCanvas.width));
      const fullCanvas = document.createElement("canvas");
      fullCanvas.width = srcCanvas.width + bleedPx * 2;
      fullCanvas.height = srcCanvas.height + bleedPx * 2;
      const fctx = fullCanvas.getContext("2d")!;
      fctx.fillStyle = "#ffffff";
      fctx.fillRect(0, 0, fullCanvas.width, fullCanvas.height);

      fctx.drawImage(srcCanvas, bleedPx, bleedPx);

      if (options.method === "mirror") {
        fctx.save();
        fctx.translate(bleedPx, bleedPx);
        fctx.scale(1, -1);
        fctx.drawImage(srcCanvas, 0, 0, srcCanvas.width, bleedPx, 0, 0, srcCanvas.width, bleedPx);
        fctx.restore();

        fctx.save();
        fctx.translate(bleedPx, bleedPx + srcCanvas.height + bleedPx);
        fctx.scale(1, -1);
        fctx.drawImage(
          srcCanvas,
          0,
          srcCanvas.height - bleedPx,
          srcCanvas.width,
          bleedPx,
          0,
          0,
          srcCanvas.width,
          bleedPx
        );
        fctx.restore();

        fctx.save();
        fctx.translate(bleedPx, 0);
        fctx.scale(-1, 1);
        fctx.drawImage(fullCanvas, bleedPx, 0, bleedPx, fullCanvas.height, 0, 0, bleedPx, fullCanvas.height);
        fctx.restore();

        fctx.save();
        fctx.translate(bleedPx + srcCanvas.width + bleedPx, 0);
        fctx.scale(-1, 1);
        fctx.drawImage(
          fullCanvas,
          srcCanvas.width,
          0,
          bleedPx,
          fullCanvas.height,
          0,
          0,
          bleedPx,
          fullCanvas.height
        );
        fctx.restore();
      } else {
        fctx.drawImage(srcCanvas, 0, 0, srcCanvas.width, 1, bleedPx, 0, srcCanvas.width, bleedPx);
        fctx.drawImage(
          srcCanvas,
          0,
          srcCanvas.height - 1,
          srcCanvas.width,
          1,
          bleedPx,
          bleedPx + srcCanvas.height,
          srcCanvas.width,
          bleedPx
        );
        fctx.drawImage(fullCanvas, bleedPx, 0, 1, fullCanvas.height, 0, 0, bleedPx, fullCanvas.height);
        fctx.drawImage(
          fullCanvas,
          bleedPx + srcCanvas.width - 1,
          0,
          1,
          fullCanvas.height,
          bleedPx + srcCanvas.width,
          0,
          bleedPx,
          fullCanvas.height
        );
      }

      const jpgBlob = await new Promise<Blob>((resolve) =>
        fullCanvas.toBlob((b) => resolve(b!), "image/jpeg", 0.94)
      );
      const bleedImg = await outDoc.embedJpg(await jpgBlob.arrayBuffer());
      outPage.drawImage(bleedImg, {
        x: slugPt - bleedPt,
        y: slugPt - bleedPt,
        width: trimW + bleedPt * 2,
        height: trimH + bleedPt * 2,
      });

      outPage.drawPage(embedded, {
        x: slugPt,
        y: slugPt,
        width: trimW,
        height: trimH,
      });
    }

    const markColor = cmyk(1, 1, 1, 1);
    const corners = [
      { x: slugPt, y: slugPt, dx: -1, dy: -1 },
      { x: slugPt + trimW, y: slugPt, dx: 1, dy: -1 },
      { x: slugPt, y: slugPt + trimH, dx: -1, dy: 1 },
      { x: slugPt + trimW, y: slugPt + trimH, dx: 1, dy: 1 },
    ];
    for (const c of corners) {
      outPage.drawLine({
        start: { x: c.x + c.dx * (bleedPt + markOffsetPt), y: c.y },
        end: { x: c.x + c.dx * (bleedPt + markOffsetPt + markLenPt), y: c.y },
        thickness: 0.35,
        color: markColor,
      });
      outPage.drawLine({
        start: { x: c.x, y: c.y + c.dy * (bleedPt + markOffsetPt) },
        end: { x: c.x, y: c.y + c.dy * (bleedPt + markOffsetPt + markLenPt) },
        thickness: 0.35,
        color: markColor,
      });
    }

    if (options.includeRegistrationMarks) {
      const regPoints = [
        { x: slugPt + trimW / 2, y: slugPt - bleedPt - mmToPt(3.5) },
        { x: slugPt + trimW / 2, y: slugPt + trimH + bleedPt + mmToPt(3.5) },
        { x: slugPt - bleedPt - mmToPt(3.5), y: slugPt + trimH / 2 },
        { x: slugPt + trimW + bleedPt + mmToPt(3.5), y: slugPt + trimH / 2 },
      ];
      for (const rp of regPoints) {
        outPage.drawCircle({
          x: rp.x,
          y: rp.y,
          size: 3.5,
          borderColor: markColor,
          borderWidth: 0.35,
        });
        outPage.drawLine({
          start: { x: rp.x - 5.5, y: rp.y },
          end: { x: rp.x + 5.5, y: rp.y },
          thickness: 0.35,
          color: markColor,
        });
        outPage.drawLine({
          start: { x: rp.x, y: rp.y - 5.5 },
          end: { x: rp.x, y: rp.y + 5.5 },
          thickness: 0.35,
          color: markColor,
        });
      }
    }
  }

  const saved = await outDoc.save();
  return {
    blob: new Blob([new Uint8Array(saved)], { type: "application/pdf" }),
    pageCount: srcPages.length,
    summary: [
      `Added ${options.bleedMm} mm ${options.method} bleed across ${srcPages.length} page(s).`,
      "Wrote true PDF TrimBox, BleedBox, and MediaBox metadata for RIP compatibility.",
      "Drew 0.35 pt 4-plate registration crop marks strictly outside BleedBox.",
    ],
  };
}

export interface BookletSignatureSheet {
  sheetNumber: number;
  frontLeft: number | null;
  frontRight: number | null;
  backLeft: number | null;
  backRight: number | null;
  creepShiftMm: number;
}

export function computeBookletSignatures(
  originalPages: number,
  caliperMm = 0.105
): {
  paddedPages: number;
  blanksAdded: number;
  sheets: BookletSignatureSheet[];
  totalCreepMm: number;
} {
  const paddedPages = Math.max(4, Math.ceil(originalPages / 4) * 4);
  const blanksAdded = paddedPages - originalPages;
  const sheetCount = paddedPages / 4;
  const totalCreepMm = Number(((sheetCount - 1) * caliperMm).toFixed(2));
  const sheets: BookletSignatureSheet[] = [];

  const pageOrNull = (n: number) => (n <= originalPages ? n : null);

  for (let k = 0; k < sheetCount; k++) {
    sheets.push({
      sheetNumber: k + 1,
      frontLeft: pageOrNull(paddedPages - 2 * k),
      frontRight: pageOrNull(2 * k + 1),
      backLeft: pageOrNull(2 * k + 2),
      backRight: pageOrNull(paddedPages - 2 * k - 1),
      creepShiftMm: Number((k * (caliperMm / 2)).toFixed(2)),
    });
  }

  return { paddedPages, blanksAdded, sheets, totalCreepMm };
}

export async function generateBookletImposedPdf(
  file: File,
  options: {
    sheetWidthMm: number;
    sheetHeightMm: number;
    caliperMm: number;
    enableCreepCompensation: boolean;
    addFoldTicks: boolean;
  }
): Promise<{ blob: Blob; sheetCount: number; blanksAdded: number }> {
  const bytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const srcPages = srcDoc.getPages();
  const sig = computeBookletSignatures(srcPages.length, options.caliperMm);

  const outDoc = await PDFDocument.create();
  const sheetW = mmToPt(Math.max(options.sheetWidthMm, options.sheetHeightMm));
  const sheetH = mmToPt(Math.min(options.sheetWidthMm, options.sheetHeightMm));
  const halfW = sheetW / 2;

  const embeddedPages = await outDoc.embedPages(srcPages);

  const drawSide = (leftNum: number | null, rightNum: number | null, creepMm: number) => {
    const outPage = outDoc.addPage([sheetW, sheetH]);
    const shiftPt = options.enableCreepCompensation ? mmToPt(creepMm) : 0;

    if (leftNum !== null) {
      const ep = embeddedPages[leftNum - 1];
      const scale = Math.min(halfW / ep.width, sheetH / ep.height);
      const dw = ep.width * scale;
      const dh = ep.height * scale;
      outPage.drawPage(ep, {
        x: halfW - dw + shiftPt,
        y: (sheetH - dh) / 2,
        xScale: scale,
        yScale: scale,
      });
    }

    if (rightNum !== null) {
      const ep = embeddedPages[rightNum - 1];
      const scale = Math.min(halfW / ep.width, sheetH / ep.height);
      const dw = ep.width * scale;
      const dh = ep.height * scale;
      outPage.drawPage(ep, {
        x: halfW - shiftPt,
        y: (sheetH - dh) / 2,
        xScale: scale,
        yScale: scale,
      });
    }

    if (options.addFoldTicks) {
      const tickColor = cmyk(0, 0, 0, 1);
      outPage.drawLine({
        start: { x: halfW, y: 0 },
        end: { x: halfW, y: mmToPt(4) },
        thickness: 0.4,
        color: tickColor,
      });
      outPage.drawLine({
        start: { x: halfW, y: sheetH - mmToPt(4) },
        end: { x: halfW, y: sheetH },
        thickness: 0.4,
        color: tickColor,
      });
    }
  };

  for (const s of sig.sheets) {
    drawSide(s.frontLeft, s.frontRight, s.creepShiftMm);
    drawSide(s.backLeft, s.backRight, s.creepShiftMm);
  }

  const saved = await outDoc.save();
  return {
    blob: new Blob([new Uint8Array(saved)], { type: "application/pdf" }),
    sheetCount: sig.sheets.length,
    blanksAdded: sig.blanksAdded,
  };
}

export async function exportDeviceCmykOrGrayPdf(
  file: File,
  options: {
    mode: "cmyk" | "gray";
    profileId: CmykProfileId;
    dpi: number;
    preservePureK: boolean;
  }
): Promise<{ blob: Blob; pageCount: number }> {
  const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
  const outDoc = await PDFDocument.create();

  const embedCanvasPage = (canvas: HTMLCanvasElement, wPt: number, hPt: number) => {
    const page = outDoc.addPage([wPt, hPt]);
    page.setMediaBox(0, 0, wPt, hPt);
    page.setTrimBox(0, 0, wPt, hPt);

    const rawBytes =
      options.mode === "cmyk"
        ? convertCanvasToDeviceCmykBytes(canvas, options.profileId, options.preservePureK)
        : convertCanvasToDeviceGrayBytes(canvas, options.preservePureK);

    const imgStream = outDoc.context.flateStream(rawBytes, {
      Type: "XObject",
      Subtype: "Image",
      Width: canvas.width,
      Height: canvas.height,
      BitsPerComponent: 8,
      ColorSpace: options.mode === "cmyk" ? "DeviceCMYK" : "DeviceGray",
    });
    const imgRef = outDoc.context.register(imgStream);
    const xObjName = PDFName.of("Im0");
    page.node.setXObject(xObjName, imgRef);

    const contentStream = outDoc.context.flateStream(
      `q ${wPt.toFixed(3)} 0 0 ${hPt.toFixed(3)} 0 0 cm /Im0 Do Q`
    );
    const contentRef = outDoc.context.register(contentStream);
    page.node.set(PDFName.of("Contents"), contentRef);
  };

  if (isPdf) {
    const pdfjs = await import("pdfjs-dist");
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    pdfjs.GlobalWorkerOptions.workerSrc = `${origin}/pdf.worker.min.js`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    let pdf;
    try {
      pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    } catch {
      const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs");
      (globalThis as unknown as { pdfjsWorker?: unknown }).pdfjsWorker = workerMod;
      pdf = await pdfjs.getDocument({ data: bytes.slice() }).promise;
    }

    const maxPages = Math.min(pdf.numPages, 25);
    const renderScale = Math.max(1.2, Math.min(3.5, options.dpi / 72));

    for (let p = 1; p <= maxPages; p++) {
      const pg = await pdf.getPage(p);
      const vp1 = pg.getViewport({ scale: 1 });
      const cappedScale = Math.min(
        renderScale,
        2400 / Math.max(vp1.width, vp1.height, 1)
      );
      const vp = pg.getViewport({ scale: cappedScale });

      const canvas = document.createElement("canvas");
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await pg.render({ canvasContext: ctx, viewport: vp, canvas }).promise;

      embedCanvasPage(canvas, vp1.width, vp1.height);
    }

    const saved = await outDoc.save();
    return {
      blob: new Blob([new Uint8Array(saved)], { type: "application/pdf" }),
      pageCount: maxPages,
    };
  }

  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not load image."));
    el.src = url;
  });
  URL.revokeObjectURL(url);

  const maxEdge = 2400;
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight, 1));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const wPt = (img.naturalWidth / Math.max(72, options.dpi)) * 72;
  const hPt = (img.naturalHeight / Math.max(72, options.dpi)) * 72;
  embedCanvasPage(canvas, wPt, hPt);

  const saved = await outDoc.save();
  return {
    blob: new Blob([new Uint8Array(saved)], { type: "application/pdf" }),
    pageCount: 1,
  };
}

const EAN13_L = [
  "0001101",
  "0011001",
  "0010011",
  "0111101",
  "0100011",
  "0110001",
  "0101111",
  "0111011",
  "0110111",
  "0001011",
];
const EAN13_G = [
  "0100111",
  "0110011",
  "0011011",
  "0100001",
  "0011101",
  "0111001",
  "0000101",
  "0010001",
  "0001001",
  "0010111",
];
const EAN13_R = [
  "1110010",
  "1100110",
  "1101100",
  "1000010",
  "1011100",
  "1001110",
  "1010000",
  "1000100",
  "1001000",
  "1110100",
];
const EAN13_PARITY = [
  "LLLLLL",
  "LLGLGG",
  "LLGGLG",
  "LLGGGL",
  "LGLLGG",
  "LGGLLG",
  "LGGGLL",
  "LGLGLG",
  "LGLGGL",
  "LGGLGL",
];

export function computeEan13CheckDigit(digits12: string): string {
  const clean = digits12.replace(/\D/g, "").padEnd(12, "0").slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(clean[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return String((10 - (sum % 10)) % 10);
}

export function encodeEan13Modules(rawDigits: string): {
  code13: string;
  modules: string;
} {
  const clean = rawDigits.replace(/\D/g, "");
  const base12 = clean.padEnd(12, "0").slice(0, 12);
  const check = computeEan13CheckDigit(base12);
  const code13 = `${base12}${check}`;
  const parity = EAN13_PARITY[Number(code13[0])];

  let bits = "101";
  for (let i = 0; i < 6; i++) {
    const d = Number(code13[i + 1]);
    bits += parity[i] === "L" ? EAN13_L[d] : EAN13_G[d];
  }
  bits += "01010";
  for (let i = 0; i < 6; i++) {
    const d = Number(code13[i + 7]);
    bits += EAN13_R[d];
  }
  bits += "101";

  return { code13, modules: bits };
}

export async function generatePureKBarcodePdf(
  rawDigits: string,
  magnificationPercent = 100
): Promise<{ blob: Blob; code13: string; widthMm: number; heightMm: number }> {
  const { code13, modules } = encodeEan13Modules(rawDigits);
  const mag = Math.max(80, Math.min(200, magnificationPercent)) / 100;
  const xDimMm = 0.33 * mag;
  const leftQuietMm = 11 * xDimMm;
  const rightQuietMm = 7 * xDimMm;
  const barHeightMm = 22.86 * mag;
  const totalWidthMm = Number((leftQuietMm + modules.length * xDimMm + rightQuietMm).toFixed(2));
  const totalHeightMm = Number((barHeightMm + 4.5 * mag).toFixed(2));

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pageW = mmToPt(totalWidthMm);
  const pageH = mmToPt(totalHeightMm);
  const page = doc.addPage([pageW, pageH]);
  page.setMediaBox(0, 0, pageW, pageH);
  page.setTrimBox(0, 0, pageW, pageH);

  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageW,
    height: pageH,
    color: rgb(1, 1, 1),
  });

  const startXPt = mmToPt(leftQuietMm);
  const xDimPt = mmToPt(xDimMm);
  const baseYPt = mmToPt(3.2 * mag);
  const fullBarPt = mmToPt(barHeightMm);
  const shortBarPt = mmToPt(barHeightMm - 1.65 * mag);
  const pureK = cmyk(0, 0, 0, 1);

  for (let i = 0; i < modules.length; i++) {
    if (modules[i] !== "1") continue;
    const isGuard = i < 3 || (i >= 45 && i < 50) || i >= 92;
    page.drawRectangle({
      x: startXPt + i * xDimPt,
      y: isGuard ? baseYPt - mmToPt(1.65 * mag) : baseYPt,
      width: xDimPt,
      height: isGuard ? fullBarPt : shortBarPt,
      color: pureK,
    });
  }

  const fontSize = Math.max(7, 9 * mag);
  page.drawText(`${code13[0]}  ${code13.slice(1, 7)}  ${code13.slice(7)}`, {
    x: mmToPt(leftQuietMm * 0.45),
    y: mmToPt(0.8 * mag),
    size: fontSize,
    font,
    color: pureK,
  });

  const saved = await doc.save();
  return {
    blob: new Blob([new Uint8Array(saved)], { type: "application/pdf" }),
    code13,
    widthMm: totalWidthMm,
    heightMm: totalHeightMm,
  };
}
