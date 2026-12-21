import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFStream,
  PDFString,
  PDFHexString,
} from "pdf-lib";
import { ptToMm } from "./print-standards";

export interface PdfFontAuditItem {
  name: string;
  cleanName: string;
  subtype: string;
  embedded: boolean;
  subset: boolean;
  isType3: boolean;
  isBase14: boolean;
}

export interface PdfSpotPlateItem {
  name: string;
  category: "technical" | "pantone" | "spot";
  normalizedKey: string;
}

export interface PdfBoxGeometryMm {
  hasExplicitTrimBox: boolean;
  hasExplicitBleedBox: boolean;
  mediaWidthMm: number;
  mediaHeightMm: number;
  trimWidthMm: number;
  trimHeightMm: number;
  bleedTopMm: number;
  bleedRightMm: number;
  bleedBottomMm: number;
  bleedLeftMm: number;
  minBleedMm: number;
}

export interface PdfPlacedImageDpi {
  pageNumber: number;
  pixelWidth: number;
  pixelHeight: number;
  printedWidthMm: number;
  printedHeightMm: number;
  effectiveDpiX: number;
  effectiveDpiY: number;
  effectiveDpi: number;
  isDistorted: boolean;
}

export interface PdfDeepInspectionResult {
  pdfVersion: string;
  pdfXStandard: string | null;
  outputIntentName: string | null;
  isEncrypted: boolean;
  pageCount: number;
  hasMixedPageSizes: boolean;
  saddleStitchMultipleOf4: boolean;
  blankPagesNeededForBooklet: number;
  colorSpacesFound: string[];
  hasRgbContent: boolean;
  hasCmykContent: boolean;
  hasGrayContent: boolean;
  spotPlates: PdfSpotPlateItem[];
  technicalPlates: PdfSpotPlateItem[];
  duplicateSpotWarnings: string[];
  fonts: PdfFontAuditItem[];
  unembeddedFonts: PdfFontAuditItem[];
  type3Fonts: PdfFontAuditItem[];
  pageBoxes: PdfBoxGeometryMm[];
  pagesMissingTrimBox: number[];
  pagesMissingBleed: number[];
  hasLiveTransparency: boolean;
  hasOverprint: boolean;
  hasWhiteOverprintRisk: boolean;
  hasAnnotations: boolean;
  hasAcroForm: boolean;
  hasJavaScript: boolean;
  hasAttachments: boolean;
  hiddenLayerNames: string[];
  placedImages: PdfPlacedImageDpi[];
  lowResImages: PdfPlacedImageDpi[];
  minStrokePt: number | null;
  hairlinePages: number[];
}

const TECHNICAL_SPOT_REGEX =
  /cutcontour|perfcut|dieline|die[-_\s]?line|die[-_\s]?cut|thru[-_\s]?cut|crease|fold|score|perf|varnish|spot[-_\s]?uv|uv[-_\s]?spot|foil|emboss|deboss|white[-_\s]?ink|rdg[-_\s]?white|\bw1\b|underbase/i;

const STANDARD_BASE14_FONTS = new Set([
  "helvetica",
  "helvetica-bold",
  "helvetica-oblique",
  "helvetica-boldoblique",
  "times-roman",
  "times-bold",
  "times-italic",
  "times-bolditalic",
  "courier",
  "courier-bold",
  "courier-oblique",
  "courier-boldoblique",
  "symbol",
  "zapfdingbats",
]);

function pdfNumberVal(item: unknown): number {
  if (item instanceof PDFNumber) return item.asNumber();
  return 0;
}

function readRectArray(arr: PDFArray | undefined): [number, number, number, number] | null {
  if (!arr || arr.size() < 4) return null;
  return [
    pdfNumberVal(arr.lookup(0)),
    pdfNumberVal(arr.lookup(1)),
    pdfNumberVal(arr.lookup(2)),
    pdfNumberVal(arr.lookup(3)),
  ];
}

function pdfStringVal(item: unknown): string {
  if (item instanceof PDFString) return item.decodeText();
  if (item instanceof PDFHexString) return item.decodeText();
  if (item instanceof PDFName) return item.decodeText();
  return "";
}

function decodePdfNameHex(raw: string): string {
  return raw
    .replace(/^\//, "")
    .replace(/#([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .trim();
}

function normalizeSpotKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/pantone/g, "pms")
    .replace(/(\d+)\s*(cp|cvc|cv|ec|up|c|u)\b/g, "$1")
    .replace(/\b(cp|cvc|cv|ec|up|c|u)\b/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function classifySpotPlate(rawName: string): PdfSpotPlateItem {
  const clean = decodePdfNameHex(rawName);
  const category = TECHNICAL_SPOT_REGEX.test(clean)
    ? "technical"
    : /pantone|pms/i.test(clean)
      ? "pantone"
      : "spot";
  return {
    name: clean,
    category,
    normalizedKey: normalizeSpotKey(clean),
  };
}

export async function inspectPdfDeep(
  arrayBuffer: ArrayBuffer,
  pdfjsDoc?: {
    numPages: number;
    getPage: (n: number) => Promise<{
      getOperatorList: () => Promise<{ fnArray: number[]; argsArray: unknown[] }>;
      objs: { get: (id: string) => unknown; has: (id: string) => boolean };
    }>;
  },
  pdfjsOps?: Record<string, number>
): Promise<PdfDeepInspectionResult> {
  const bytes = new Uint8Array(arrayBuffer);
  const headerStr = new TextDecoder("latin1").decode(bytes.slice(0, 16));
  const versionMatch = headerStr.match(/%PDF-(\d+\.\d+)/);
  const pdfVersion = versionMatch ? versionMatch[1] : "1.7";

  const pdfDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const isEncrypted = pdfDoc.isEncrypted;
  const pages = pdfDoc.getPages();
  const pageCount = pages.length;

  const infoRef = pdfDoc.context.trailerInfo.Info;
  let pdfXStandard: string | null = null;
  if (infoRef) {
    const infoDict = pdfDoc.context.lookup(infoRef);
    if (infoDict instanceof PDFDict) {
      const gts = infoDict.lookup(PDFName.of("GTS_PDFXVersion"));
      if (gts) pdfXStandard = pdfStringVal(gts) || null;
    }
  }

  let outputIntentName: string | null = null;
  const oiObj = pdfDoc.catalog.lookup(PDFName.of("OutputIntents"));
  if (oiObj instanceof PDFArray && oiObj.size() > 0) {
    const firstOi = oiObj.lookup(0);
    if (firstOi instanceof PDFDict) {
      const cond =
        pdfStringVal(firstOi.lookup(PDFName.of("OutputConditionIdentifier"))) ||
        pdfStringVal(firstOi.lookup(PDFName.of("Info"))) ||
        pdfStringVal(firstOi.lookup(PDFName.of("OutputCondition")));
      if (cond) outputIntentName = cond;
    }
  }

  const colorSpacesSet = new Set<string>();
  const spotMap = new Map<string, PdfSpotPlateItem>();
  const fontMap = new Map<string, PdfFontAuditItem>();
  let hasLiveTransparency = false;
  let hasOverprint = false;
  let hasAnnotations = false;
  const visitedDicts = new Set<PDFDict>();

  const inspectColorSpaceValue = (csObj: unknown) => {
    if (!csObj) return;
    if (csObj instanceof PDFName) {
      colorSpacesSet.add(csObj.decodeText().replace(/^\//, ""));
      return;
    }
    if (csObj instanceof PDFArray && csObj.size() > 0) {
      const family = csObj.lookup(0);
      if (family instanceof PDFName) {
        const famName = family.decodeText().replace(/^\//, "");
        if (famName === "Separation" && csObj.size() >= 2) {
          const spotRaw = pdfStringVal(csObj.lookup(1));
          if (spotRaw && !/^all$|^none$/i.test(spotRaw)) {
            const plate = classifySpotPlate(spotRaw);
            spotMap.set(plate.name, plate);
          }
          colorSpacesSet.add("Separation");
        } else if (famName === "DeviceN" && csObj.size() >= 2) {
          const namesArr = csObj.lookup(1);
          if (namesArr instanceof PDFArray) {
            for (let i = 0; i < namesArr.size(); i++) {
              const s = pdfStringVal(namesArr.lookup(i));
              if (s && !/^(cyan|magenta|yellow|black|all|none)$/i.test(s)) {
                const plate = classifySpotPlate(s);
                spotMap.set(plate.name, plate);
              }
            }
          }
          colorSpacesSet.add("DeviceN");
        } else if (famName === "ICCBased" && csObj.size() >= 2) {
          const stream = csObj.lookup(1);
          if (stream instanceof PDFStream) {
            const nVal = pdfNumberVal(stream.dict.lookup(PDFName.of("N")));
            if (nVal === 4) colorSpacesSet.add("ICCBased-CMYK");
            else if (nVal === 3) colorSpacesSet.add("ICCBased-RGB");
            else if (nVal === 1) colorSpacesSet.add("ICCBased-Gray");
            else colorSpacesSet.add("ICCBased");
          }
        } else {
          colorSpacesSet.add(famName);
        }
      }
    }
  };

  const inspectResources = (resObj: unknown, depth = 0) => {
    if (depth > 4 || !(resObj instanceof PDFDict) || visitedDicts.has(resObj)) return;
    visitedDicts.add(resObj);

    const csDict = resObj.lookup(PDFName.of("ColorSpace"));
    if (csDict instanceof PDFDict) {
      for (const [, val] of csDict.entries()) {
        inspectColorSpaceValue(pdfDoc.context.lookup(val));
      }
    }

    const gsDict = resObj.lookup(PDFName.of("ExtGState"));
    if (gsDict instanceof PDFDict) {
      for (const [, val] of gsDict.entries()) {
        const gs = pdfDoc.context.lookup(val);
        if (gs instanceof PDFDict) {
          const ca = gs.lookup(PDFName.of("ca"));
          const CA = gs.lookup(PDFName.of("CA"));
          const bm = gs.lookup(PDFName.of("BM"));
          if (
            (ca instanceof PDFNumber && ca.asNumber() < 0.999) ||
            (CA instanceof PDFNumber && CA.asNumber() < 0.999) ||
            (bm instanceof PDFName && bm.decodeText().replace(/^\//, "") !== "Normal")
          ) {
            hasLiveTransparency = true;
          }
          const op = gs.lookup(PDFName.of("op"));
          const OP = gs.lookup(PDFName.of("OP"));
          if (String(op) === "true" || String(OP) === "true") {
            hasOverprint = true;
          }
        }
      }
    }

    const fontsDict = resObj.lookup(PDFName.of("Font"));
    if (fontsDict instanceof PDFDict) {
      for (const [, val] of fontsDict.entries()) {
        const font = pdfDoc.context.lookup(val);
        if (!(font instanceof PDFDict)) continue;
        const subtype = pdfStringVal(font.lookup(PDFName.of("Subtype"))).replace(/^\//, "") || "Unknown";
        const baseFont =
          pdfStringVal(font.lookup(PDFName.of("BaseFont"))).replace(/^\//, "") || "Unnamed";
        const isType3 = subtype === "Type3";
        const subset = /^[A-Z]{6}\+/.test(baseFont);
        const cleanName = subset ? baseFont.slice(7) : baseFont;
        const isBase14 = STANDARD_BASE14_FONTS.has(cleanName.toLowerCase());

        let embedded = isType3;
        let descriptor = font.lookup(PDFName.of("FontDescriptor"));
        if (!descriptor && subtype === "Type0") {
          const descArr = font.lookup(PDFName.of("DescendantFonts"));
          if (descArr instanceof PDFArray && descArr.size() > 0) {
            const descFont = descArr.lookup(0);
            if (descFont instanceof PDFDict) {
              descriptor = descFont.lookup(PDFName.of("FontDescriptor"));
            }
          }
        }
        if (descriptor instanceof PDFDict) {
          if (
            descriptor.lookup(PDFName.of("FontFile")) ||
            descriptor.lookup(PDFName.of("FontFile2")) ||
            descriptor.lookup(PDFName.of("FontFile3"))
          ) {
            embedded = true;
          }
        }

        const key = `${baseFont}:${subtype}`;
        if (!fontMap.has(key)) {
          fontMap.set(key, {
            name: baseFont,
            cleanName,
            subtype,
            embedded,
            subset,
            isType3,
            isBase14,
          });
        }
      }
    }

    const xObjDict = resObj.lookup(PDFName.of("XObject"));
    if (xObjDict instanceof PDFDict) {
      for (const [, val] of xObjDict.entries()) {
        const xObj = pdfDoc.context.lookup(val);
        if (xObj instanceof PDFStream) {
          const sub = pdfStringVal(xObj.dict.lookup(PDFName.of("Subtype"))).replace(/^\//, "");
          if (sub === "Image") {
            inspectColorSpaceValue(xObj.dict.lookup(PDFName.of("ColorSpace")));
            if (xObj.dict.lookup(PDFName.of("SMask"))) {
              hasLiveTransparency = true;
            }
          } else if (sub === "Form") {
            inspectResources(xObj.dict.lookup(PDFName.of("Resources")), depth + 1);
            if (xObj.dict.lookup(PDFName.of("Group"))) {
              hasLiveTransparency = true;
            }
          }
        }
      }
    }
  };

  const pageBoxes: PdfBoxGeometryMm[] = [];
  const pagesMissingTrimBox: number[] = [];
  const pagesMissingBleed: number[] = [];
  let hasMixedPageSizes = false;
  let refW = 0;
  let refH = 0;

  pages.forEach((page, idx) => {
    const pNum = idx + 1;
    inspectResources(page.node.Resources());

    const annots = page.node.Annots();
    if (annots && annots.size() > 0) {
      hasAnnotations = true;
    }

    const mediaArr = readRectArray(page.node.MediaBox()) ?? [0, 0, 595.28, 841.89];
    const trimRaw = page.node.TrimBox();
    const bleedRaw = page.node.BleedBox();
    const hasExplicitTrimBox = Boolean(trimRaw);
    const hasExplicitBleedBox = Boolean(bleedRaw);
    const trimArr = readRectArray(trimRaw) ?? mediaArr;
    const bleedArr = readRectArray(bleedRaw) ?? mediaArr;

    const mediaW = ptToMm(Math.abs(mediaArr[2] - mediaArr[0]));
    const mediaH = ptToMm(Math.abs(mediaArr[3] - mediaArr[1]));
    const trimW = ptToMm(Math.abs(trimArr[2] - trimArr[0]));
    const trimH = ptToMm(Math.abs(trimArr[3] - trimArr[1]));

    const bleedLeftMm = Math.max(0, Number(ptToMm(trimArr[0] - bleedArr[0]).toFixed(1)));
    const bleedBottomMm = Math.max(0, Number(ptToMm(trimArr[1] - bleedArr[1]).toFixed(1)));
    const bleedRightMm = Math.max(0, Number(ptToMm(bleedArr[2] - trimArr[2]).toFixed(1)));
    const bleedTopMm = Math.max(0, Number(ptToMm(bleedArr[3] - trimArr[3]).toFixed(1)));
    const minBleedMm = Math.min(bleedLeftMm, bleedRightMm, bleedTopMm, bleedBottomMm);

    if (!hasExplicitTrimBox) pagesMissingTrimBox.push(pNum);
    if (minBleedMm < 2.5) pagesMissingBleed.push(pNum);

    if (idx === 0) {
      refW = trimW;
      refH = trimH;
    } else if (Math.abs(trimW - refW) > 3 || Math.abs(trimH - refH) > 3) {
      hasMixedPageSizes = true;
    }

    pageBoxes.push({
      hasExplicitTrimBox,
      hasExplicitBleedBox,
      mediaWidthMm: Number(mediaW.toFixed(1)),
      mediaHeightMm: Number(mediaH.toFixed(1)),
      trimWidthMm: Number(trimW.toFixed(1)),
      trimHeightMm: Number(trimH.toFixed(1)),
      bleedTopMm,
      bleedRightMm,
      bleedBottomMm,
      bleedLeftMm,
      minBleedMm,
    });
  });

  const hasAcroForm = Boolean(pdfDoc.catalog.lookup(PDFName.of("AcroForm")));
  let hasJavaScript = Boolean(pdfDoc.catalog.lookup(PDFName.of("OpenAction")));
  let hasAttachments = false;
  const namesDict = pdfDoc.catalog.lookup(PDFName.of("Names"));
  if (namesDict instanceof PDFDict) {
    if (namesDict.lookup(PDFName.of("JavaScript"))) hasJavaScript = true;
    if (namesDict.lookup(PDFName.of("EmbeddedFiles"))) hasAttachments = true;
  }

  const hiddenLayerNames: string[] = [];
  const ocProps = pdfDoc.catalog.lookup(PDFName.of("OCProperties"));
  if (ocProps instanceof PDFDict) {
    const dDict = ocProps.lookup(PDFName.of("D"));
    if (dDict instanceof PDFDict) {
      const offArr = dDict.lookup(PDFName.of("OFF"));
      if (offArr instanceof PDFArray) {
        for (let i = 0; i < offArr.size(); i++) {
          const ocg = offArr.lookup(i);
          if (ocg instanceof PDFDict) {
            const lname = pdfStringVal(ocg.lookup(PDFName.of("Name")));
            if (lname) hiddenLayerNames.push(lname);
          }
        }
      }
    }
  }

  const placedImages: PdfPlacedImageDpi[] = [];
  let minStrokePt: number | null = null;
  const hairlinePageSet = new Set<number>();
  let opsFoundRgb = false;
  let opsFoundCmyk = false;
  let opsFoundGray = false;
  let hasWhiteOverprintRisk = false;

  if (pdfjsDoc && pdfjsOps) {
    const maxOpPages = Math.min(pdfjsDoc.numPages, 15);
    const multiplyCtm = (m1: number[], m2: number[]) => [
      m1[0] * m2[0] + m1[2] * m2[1],
      m1[1] * m2[0] + m1[3] * m2[1],
      m1[0] * m2[2] + m1[2] * m2[3],
      m1[1] * m2[2] + m1[3] * m2[3],
      m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
      m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
    ];

    for (let p = 1; p <= maxOpPages; p++) {
      try {
        const pg = await pdfjsDoc.getPage(p);
        const opList = await pg.getOperatorList();
        const stack: { ctm: number[]; lineWidth: number }[] = [];
        let ctm = [1, 0, 0, 1, 0, 0];
        let currentLineWidth = 1;
        let lastFillIsWhite = false;
        const strokeOps = new Set(
          [
            pdfjsOps.stroke,
            pdfjsOps.closeStroke,
            pdfjsOps.fillStroke,
            pdfjsOps.eoFillStroke,
            pdfjsOps.closeFillStroke,
            pdfjsOps.closeEOFillStroke,
          ].filter((v) => typeof v === "number")
        );

        for (let i = 0; i < opList.fnArray.length; i++) {
          const fn = opList.fnArray[i];
          const args = opList.argsArray[i] as unknown[];

          if (fn === pdfjsOps.save) {
            stack.push({ ctm: [...ctm], lineWidth: currentLineWidth });
          } else if (fn === pdfjsOps.restore) {
            const popped = stack.pop();
            if (popped) {
              ctm = popped.ctm;
              currentLineWidth = popped.lineWidth;
            } else {
              ctm = [1, 0, 0, 1, 0, 0];
              currentLineWidth = 1;
            }
          } else if (fn === pdfjsOps.transform && Array.isArray(args) && args.length >= 6) {
            ctm = multiplyCtm(ctm, args.slice(0, 6).map(Number));
          } else if (fn === pdfjsOps.setFillRGBColor || fn === pdfjsOps.setStrokeRGBColor) {
            opsFoundRgb = true;
            if (Array.isArray(args)) {
              const first = args[0];
              if (typeof first === "string" && /^#?ffffff$/i.test(first)) {
                lastFillIsWhite = true;
              } else if (
                args.length >= 3 &&
                Number(args[0]) >= 250 &&
                Number(args[1]) >= 250 &&
                Number(args[2]) >= 250
              ) {
                lastFillIsWhite = true;
              } else {
                lastFillIsWhite = false;
              }
            }
          } else if (fn === pdfjsOps.setFillCMYKColor || fn === pdfjsOps.setStrokeCMYKColor) {
            opsFoundCmyk = true;
            if (
              Array.isArray(args) &&
              args.length >= 4 &&
              Number(args[0]) === 0 &&
              Number(args[1]) === 0 &&
              Number(args[2]) === 0 &&
              Number(args[3]) === 0
            ) {
              lastFillIsWhite = true;
            } else {
              lastFillIsWhite = false;
            }
          } else if (fn === pdfjsOps.setFillGray || fn === pdfjsOps.setStrokeGray) {
            opsFoundGray = true;
            lastFillIsWhite = Array.isArray(args) && Number(args[0]) >= 0.99;
          } else if (fn === pdfjsOps.setLineWidth && Array.isArray(args) && args.length >= 1) {
            currentLineWidth = Number(args[0]);
          } else if (strokeOps.has(fn)) {
            const detScale = Math.sqrt(Math.abs(ctm[0] * ctm[3] - ctm[1] * ctm[2])) || 1;
            const effectiveLw = currentLineWidth * detScale;
            if (effectiveLw >= 0 && effectiveLw < 0.25) {
              hairlinePageSet.add(p);
            }
            if (effectiveLw >= 0 && (minStrokePt === null || effectiveLw < minStrokePt)) {
              minStrokePt = Number(effectiveLw.toFixed(2));
            }
          } else if (
            (fn === pdfjsOps.paintImageXObject || fn === pdfjsOps.paintInlineImageXObject) &&
            Array.isArray(args)
          ) {
            let pxW = 0;
            let pxH = 0;
            if (fn === pdfjsOps.paintImageXObject && typeof args[0] === "string") {
              if (pg.objs.has(args[0])) {
                const imgObj = pg.objs.get(args[0]) as { width?: number; height?: number } | null;
                pxW = imgObj?.width ?? 0;
                pxH = imgObj?.height ?? 0;
              }
            } else if (fn === pdfjsOps.paintInlineImageXObject && args[0] && typeof args[0] === "object") {
              const inlineImg = args[0] as { width?: number; height?: number };
              pxW = inlineImg.width ?? 0;
              pxH = inlineImg.height ?? 0;
            }

            if (pxW >= 24 && pxH >= 24) {
              const wPt = Math.hypot(ctm[0], ctm[1]);
              const hPt = Math.hypot(ctm[2], ctm[3]);
              if (wPt >= 8 && hPt >= 8) {
                const dpiX = Math.round(pxW / (wPt / 72));
                const dpiY = Math.round(pxH / (hPt / 72));
                const eff = Math.min(dpiX, dpiY);
                const distorted = Math.abs(dpiX - dpiY) / Math.max(1, dpiX, dpiY) > 0.08;
                placedImages.push({
                  pageNumber: p,
                  pixelWidth: pxW,
                  pixelHeight: pxH,
                  printedWidthMm: Number(ptToMm(wPt).toFixed(1)),
                  printedHeightMm: Number(ptToMm(hPt).toFixed(1)),
                  effectiveDpiX: dpiX,
                  effectiveDpiY: dpiY,
                  effectiveDpi: eff,
                  isDistorted: distorted,
                });
              }
            }
          }

          if (hasOverprint && lastFillIsWhite) {
            hasWhiteOverprintRisk = true;
          }
        }
      } catch {
        // skip page operator error
      }
    }
  }

  if (opsFoundRgb) colorSpacesSet.add("DeviceRGB");
  if (opsFoundCmyk) colorSpacesSet.add("DeviceCMYK");
  if (opsFoundGray) colorSpacesSet.add("DeviceGray");

  const colorSpacesFound = Array.from(colorSpacesSet);
  const hasRgbContent = colorSpacesFound.some((cs) => /rgb/i.test(cs));
  const hasCmykContent = colorSpacesFound.some((cs) => /cmyk/i.test(cs));
  const hasGrayContent = colorSpacesFound.some((cs) => /gray/i.test(cs));

  const allSpots = Array.from(spotMap.values());
  const technicalPlates = allSpots.filter((s) => s.category === "technical");
  const brandSpots = allSpots.filter((s) => s.category !== "technical");

  const dupByKey = new Map<string, string[]>();
  brandSpots.forEach((s) => {
    const arr = dupByKey.get(s.normalizedKey) ?? [];
    arr.push(s.name);
    dupByKey.set(s.normalizedKey, arr);
  });
  const duplicateSpotWarnings: string[] = [];
  for (const [, names] of dupByKey.entries()) {
    if (names.length > 1) {
      duplicateSpotWarnings.push(names.join(" vs "));
    }
  }

  const fonts = Array.from(fontMap.values());
  const unembeddedFonts = fonts.filter((f) => !f.embedded && !f.isBase14);
  const type3Fonts = fonts.filter((f) => f.isType3);
  const lowResImages = placedImages.filter((img) => img.effectiveDpi < 250);

  const rem4 = pageCount % 4;
  const blankPagesNeededForBooklet = rem4 === 0 ? 0 : 4 - rem4;

  return {
    pdfVersion,
    pdfXStandard,
    outputIntentName,
    isEncrypted,
    pageCount,
    hasMixedPageSizes,
    saddleStitchMultipleOf4: rem4 === 0,
    blankPagesNeededForBooklet,
    colorSpacesFound,
    hasRgbContent,
    hasCmykContent,
    hasGrayContent,
    spotPlates: allSpots,
    technicalPlates,
    duplicateSpotWarnings,
    fonts,
    unembeddedFonts,
    type3Fonts,
    pageBoxes,
    pagesMissingTrimBox,
    pagesMissingBleed,
    hasLiveTransparency,
    hasOverprint,
    hasWhiteOverprintRisk,
    hasAnnotations,
    hasAcroForm,
    hasJavaScript,
    hasAttachments,
    hiddenLayerNames,
    placedImages,
    lowResImages,
    minStrokePt,
    hairlinePages: Array.from(hairlinePageSet).sort((a, b) => a - b),
  };
}
