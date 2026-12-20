import JSZip from "jszip";
import mammoth from "mammoth";
import { renderAsync as renderDocxPreviewAsync } from "docx-preview";
import { domToCanvas } from "modern-screenshot";

export interface DocxMarginsMm {
  top: number;
  right: number;
  bottom: number;
  left: number;
  footer: number;
  header: number;
  gutter: number;
}

export interface DocxTextRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  isLink?: boolean;
  isCode?: boolean;
}

export interface DocxTableCell {
  runs: DocxTextRun[];
  isHeader: boolean;
  colSpan: number;
  bgHex?: string;
}

export interface DocxTableRow {
  cells: DocxTableCell[];
  isHeaderRow: boolean;
}

export type DocxBlock =
  | { type: "heading"; level: number; runs: DocxTextRun[] }
  | {
      type: "paragraph";
      runs: DocxTextRun[];
      listMarker?: string;
      indentLevel?: number;
    }
  | {
      type: "table";
      rows: DocxTableRow[];
      colWidthRatios: number[];
      hasBorders: boolean;
    }
  | { type: "image"; dataUrl: string; alt?: string }
  | { type: "hr" };

export interface ParsedDocxDocument {
  widthMm: number;
  heightMm: number;
  orientation: "portrait" | "landscape";
  marginsMm: DocxMarginsMm;
  hasActualFooter: boolean;
  hasPageNumberField: boolean;
  footerText: string;
  hasActualHeader: boolean;
  headerText: string;
  lowResMediaCount: number;
  blocks: DocxBlock[];
}

export interface RenderedDocxPage {
  pageNumber: number;
  canvas: HTMLCanvasElement;
  widthMm: number;
  heightMm: number;
}

function twipsToMm(twips: number): number {
  return (twips / 1440) * 25.4;
}

export async function probeDocxDimensionsMm(
  file: File
): Promise<{ widthMm: number; heightMm: number; orientation: "portrait" | "landscape" } | null> {
  try {
    const buffer = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buffer);
    const docXml = await zip.file("word/document.xml")?.async("string");
    if (!docXml) return null;
    const parser = new DOMParser();
    const xml = parser.parseFromString(docXml, "application/xml");
    const { widthMm, heightMm, orientation } = extractPageSizeFromXml(xml);
    return { widthMm, heightMm, orientation };
  } catch {
    return null;
  }
}

function getElementsByLocalName(root: Document | Element, localName: string): Element[] {
  const byNs = Array.from(root.getElementsByTagName(`w:${localName}`));
  if (byNs.length > 0) return byNs;
  const all = Array.from(root.getElementsByTagName("*"));
  return all.filter((el) => el.localName === localName);
}

function getAttr(el: Element | null, name: string): string | null {
  if (!el) return null;
  return (
    el.getAttribute(`w:${name}`) ??
    el.getAttribute(name) ??
    el.getAttributeNS(
      "http://schemas.openxmlformats.org/wordprocessingml/2006/main",
      name
    ) ??
    null
  );
}

function extractPageSizeFromXml(xml: Document): {
  widthMm: number;
  heightMm: number;
  orientation: "portrait" | "landscape";
} {
  let widthMm = 210;
  let heightMm = 297;
  let orientation: "portrait" | "landscape" = "portrait";

  const pgSizes = getElementsByLocalName(xml, "pgSz");
  const pgSz = pgSizes.length > 0 ? pgSizes[pgSizes.length - 1] : null;
  if (pgSz) {
    const rawW = Number(getAttr(pgSz, "w") || "11906");
    const rawH = Number(getAttr(pgSz, "h") || "16838");
    const orientAttr = (getAttr(pgSz, "orient") || "").toLowerCase();

    let wMm = Number(twipsToMm(rawW).toFixed(1));
    let hMm = Number(twipsToMm(rawH).toFixed(1));

    if (orientAttr === "landscape" && wMm < hMm) {
      [wMm, hMm] = [hMm, wMm];
    } else if (orientAttr === "portrait" && wMm > hMm) {
      [wMm, hMm] = [hMm, wMm];
    }

    if (wMm >= 40 && hMm >= 40) {
      widthMm = wMm;
      heightMm = hMm;
      orientation = widthMm > heightMm ? "landscape" : "portrait";
    }
  }

  return { widthMm, heightMm, orientation };
}

interface OoxmlTableMeta {
  colWidthsTwips: number[];
  headerRowCount: number;
  cellFills: (string | undefined)[][];
  hasBorders: boolean;
}

function normalizeHexFill(raw: string | null): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^#/, "").toUpperCase();
  if (cleaned === "AUTO" || cleaned === "FFFFFF" || cleaned === "NONE") return undefined;
  if (/^[0-9A-F]{6}$/.test(cleaned)) return `#${cleaned}`;
  return undefined;
}

function extractOoxmlTablesMeta(xml: Document): OoxmlTableMeta[] {
  const tblEls = getElementsByLocalName(xml, "tbl");
  return tblEls.map((tbl) => {
    const gridCols = getElementsByLocalName(tbl, "gridCol");
    const colWidthsTwips = gridCols
      .map((c) => Number(getAttr(c, "w") || "0"))
      .filter((n) => n > 0);

    const directRows = Array.from(tbl.childNodes).filter(
      (n): n is Element => n.nodeType === 1 && (n as Element).localName === "tr"
    );

    let headerRowCount = 0;
    const cellFills: (string | undefined)[][] = [];

    directRows.forEach((tr, rIdx) => {
      const trPr = Array.from(tr.childNodes).find(
        (n): n is Element => n.nodeType === 1 && (n as Element).localName === "trPr"
      );
      if (trPr && getElementsByLocalName(trPr, "tblHeader").length > 0 && rIdx === headerRowCount) {
        headerRowCount++;
      }

      const directCells = Array.from(tr.childNodes).filter(
        (n): n is Element => n.nodeType === 1 && (n as Element).localName === "tc"
      );
      const rowFills = directCells.map((tc) => {
        const tcPr = Array.from(tc.childNodes).find(
          (n): n is Element => n.nodeType === 1 && (n as Element).localName === "tcPr"
        );
        if (!tcPr) return undefined;
        const shd = getElementsByLocalName(tcPr, "shd")[0];
        return normalizeHexFill(getAttr(shd, "fill"));
      });
      cellFills.push(rowFills);
    });

    const bordersEl = getElementsByLocalName(tbl, "tblBorders")[0];
    let hasBorders = true;
    if (bordersEl) {
      const insideH = getElementsByLocalName(bordersEl, "insideH")[0];
      const topB = getElementsByLocalName(bordersEl, "top")[0];
      if (getAttr(insideH, "val") === "none" && getAttr(topB, "val") === "none") {
        hasBorders = false;
      }
    }

    return { colWidthsTwips, headerRowCount, cellFills, hasBorders };
  });
}

function extractInlineRuns(
  node: Node,
  inherited: { bold?: boolean; italic?: boolean; isLink?: boolean; isCode?: boolean } = {}
): DocxTextRun[] {
  const runs: DocxTextRun[] = [];

  if (node.nodeType === Node.TEXT_NODE) {
    const raw = (node.textContent || "").replace(/\s+/g, " ");
    if (raw) {
      runs.push({ text: raw, ...inherited });
    }
    return runs;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) return runs;
  const el = node as Element;
  const tag = el.tagName.toLowerCase();

  if (tag === "br") {
    runs.push({ text: "\n", ...inherited });
    return runs;
  }

  const nextStyle = { ...inherited };
  if (tag === "strong" || tag === "b" || tag === "th") nextStyle.bold = true;
  if (tag === "em" || tag === "i") nextStyle.italic = true;
  if (tag === "a") nextStyle.isLink = true;
  if (tag === "code" || tag === "pre") nextStyle.isCode = true;

  for (const child of Array.from(el.childNodes)) {
    runs.push(...extractInlineRuns(child, nextStyle));
  }

  const merged: DocxTextRun[] = [];
  for (const run of runs) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.text !== "\n" &&
      run.text !== "\n" &&
      Boolean(prev.bold) === Boolean(run.bold) &&
      Boolean(prev.italic) === Boolean(run.italic) &&
      Boolean(prev.isLink) === Boolean(run.isLink) &&
      Boolean(prev.isCode) === Boolean(run.isCode)
    ) {
      prev.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}

function runsToPlainText(runs: DocxTextRun[]): string {
  return runs.map((r) => r.text).join("").trim();
}

function computeTableColumnRatios(
  rows: DocxTableRow[],
  ooxmlMeta?: OoxmlTableMeta
): number[] {
  const numCols = Math.max(
    1,
    ...rows.map((r) => r.cells.reduce((acc, c) => acc + Math.max(1, c.colSpan), 0))
  );

  if (ooxmlMeta && ooxmlMeta.colWidthsTwips.length === numCols) {
    const total = ooxmlMeta.colWidthsTwips.reduce((a, b) => a + b, 0);
    if (total > 0) {
      const ratios = ooxmlMeta.colWidthsTwips.map((w) => w / total);
      if (ratios.every((r) => r >= 0.06)) {
        return ratios;
      }
    }
  }

  if (numCols === 1) return [1];

  const colScores = new Array<number>(numCols).fill(8);
  for (const row of rows) {
    let colIdx = 0;
    for (const cell of row.cells) {
      const span = Math.max(1, cell.colSpan);
      if (span === 1 && colIdx < numCols) {
        const len = runsToPlainText(cell.runs).length;
        colScores[colIdx] = Math.max(colScores[colIdx], Math.min(72, Math.max(10, len)));
      }
      colIdx += span;
    }
  }

  const minRatio = Math.min(0.18, 0.7 / numCols);
  const scoreSum = colScores.reduce((a, b) => a + b, 0) || 1;
  const raw = colScores.map((s) => Math.max(minRatio, s / scoreSum));
  const rawSum = raw.reduce((a, b) => a + b, 0);
  return raw.map((r) => r / rawSum);
}

function parseHtmlToBlocks(html: string, ooxmlTables: OoxmlTableMeta[]): DocxBlock[] {
  const parser = new DOMParser();
  const doc = parser.parseFromString(`<div>${html}</div>`, "text/html");
  const root = doc.body.firstElementChild;
  if (!root) return [];

  const blocks: DocxBlock[] = [];
  let tableCounter = 0;

  const walk = (container: Element, indentLevel = 0) => {
    for (const child of Array.from(container.children)) {
      const tag = child.tagName.toLowerCase();

      if (/^h[1-6]$/.test(tag)) {
        const level = Number(tag.slice(1));
        const runs = extractInlineRuns(child, { bold: true });
        if (runsToPlainText(runs)) {
          blocks.push({ type: "heading", level, runs });
        }
        continue;
      }

      if (tag === "p") {
        const imgs = Array.from(child.querySelectorAll("img"));
        const runs = extractInlineRuns(child);
        if (runsToPlainText(runs)) {
          blocks.push({ type: "paragraph", runs, indentLevel });
        }
        for (const img of imgs) {
          const src = img.getAttribute("src");
          if (src && src.startsWith("data:image/")) {
            blocks.push({
              type: "image",
              dataUrl: src,
              alt: img.getAttribute("alt") || undefined,
            });
          }
        }
        continue;
      }

      if (tag === "ul" || tag === "ol") {
        const items = Array.from(child.children).filter(
          (c) => c.tagName.toLowerCase() === "li"
        );
        items.forEach((li, idx) => {
          const marker = tag === "ol" ? `${idx + 1}.` : "•";
          const clone = li.cloneNode(true) as Element;
          const nestedLists = Array.from(clone.querySelectorAll("ul, ol"));
          nestedLists.forEach((nl) => nl.remove());
          const runs = extractInlineRuns(clone);
          if (runsToPlainText(runs)) {
            blocks.push({
              type: "paragraph",
              runs,
              listMarker: marker,
              indentLevel: indentLevel + 1,
            });
          }
          const realNested = Array.from(li.children).filter((c) => {
            const t = c.tagName.toLowerCase();
            return t === "ul" || t === "ol";
          });
          realNested.forEach((nl) => walk(nl.parentElement === li ? li : nl, indentLevel + 1));
        });
        continue;
      }

      if (tag === "table") {
        const meta = ooxmlTables[tableCounter++];
        const trEls = Array.from(child.querySelectorAll("tr"));
        const rows: DocxTableRow[] = [];

        trEls.forEach((tr, rIdx) => {
          if (tr.closest("table") !== child) return;
          const cellEls = Array.from(tr.children).filter((c) => {
            const ct = c.tagName.toLowerCase();
            return ct === "td" || ct === "th";
          });
          if (cellEls.length === 0) return;

          const cells: DocxTableCell[] = cellEls.map((cellEl, cIdx) => {
            const isTh = cellEl.tagName.toLowerCase() === "th";
            const colSpan = Math.max(1, Number(cellEl.getAttribute("colspan") || "1"));
            const innerPs = Array.from(cellEl.children).filter(
              (c) => c.tagName.toLowerCase() === "p"
            );
            let runs: DocxTextRun[] = [];
            if (innerPs.length > 1) {
              innerPs.forEach((pEl, pIdx) => {
                if (pIdx > 0) runs.push({ text: "\n" });
                runs.push(...extractInlineRuns(pEl, isTh ? { bold: true } : {}));
              });
            } else {
              runs = extractInlineRuns(cellEl, isTh ? { bold: true } : {});
            }

            const bgHex = meta?.cellFills[rIdx]?.[cIdx];
            return {
              runs,
              isHeader: isTh,
              colSpan,
              bgHex,
            };
          });

          const allBoldOrHeader =
            cells.length > 0 &&
            cells.every(
              (c) =>
                c.isHeader ||
                Boolean(c.bgHex) ||
                (c.runs.length > 0 && c.runs.every((r) => r.bold || !r.text.trim()))
            );
          const isHeaderRow =
            (meta ? rIdx < meta.headerRowCount : false) ||
            (rIdx === 0 &&
              (cells.some((c) => c.isHeader) ||
                allBoldOrHeader ||
                (trEls.length >= 2 &&
                  cells.every((c) => runsToPlainText(c.runs).length <= 24))));

          if (isHeaderRow) {
            cells.forEach((c) => {
              c.isHeader = true;
              c.runs = c.runs.map((r) => ({ ...r, bold: true }));
            });
          }

          rows.push({ cells, isHeaderRow });
        });

        if (rows.length > 0) {
          const colWidthRatios = computeTableColumnRatios(rows, meta);
          blocks.push({
            type: "table",
            rows,
            colWidthRatios,
            hasBorders: meta ? meta.hasBorders : true,
          });
        }
        continue;
      }

      if (tag === "img") {
        const src = child.getAttribute("src");
        if (src && src.startsWith("data:image/")) {
          blocks.push({
            type: "image",
            dataUrl: src,
            alt: child.getAttribute("alt") || undefined,
          });
        }
        continue;
      }

      if (tag === "hr") {
        blocks.push({ type: "hr" });
        continue;
      }

      if (child.children.length > 0) {
        walk(child, indentLevel);
      } else {
        const runs = extractInlineRuns(child);
        if (runsToPlainText(runs)) {
          blocks.push({ type: "paragraph", runs, indentLevel });
        }
      }
    }
  };

  walk(root);
  return blocks;
}

export async function parseDocxDocument(arrayBuffer: ArrayBuffer): Promise<ParsedDocxDocument> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docXmlText = await zip.file("word/document.xml")?.async("string");

  let widthMm = 210;
  let heightMm = 297;
  let orientation: "portrait" | "landscape" = "portrait";
  let marginsMm: DocxMarginsMm = {
    top: 25.4,
    right: 25.4,
    bottom: 25.4,
    left: 25.4,
    footer: 12.7,
    header: 12.7,
    gutter: 0,
  };
  let ooxmlTables: OoxmlTableMeta[] = [];

  if (docXmlText) {
    const parser = new DOMParser();
    const xml = parser.parseFromString(docXmlText, "application/xml");
    const sz = extractPageSizeFromXml(xml);
    widthMm = sz.widthMm;
    heightMm = sz.heightMm;
    orientation = sz.orientation;

    const pgMars = getElementsByLocalName(xml, "pgMar");
    const pgMar = pgMars.length > 0 ? pgMars[pgMars.length - 1] : null;
    if (pgMar) {
      marginsMm = {
        top: Number(twipsToMm(Number(getAttr(pgMar, "top") || "1440")).toFixed(1)),
        right: Number(twipsToMm(Number(getAttr(pgMar, "right") || "1440")).toFixed(1)),
        bottom: Number(twipsToMm(Number(getAttr(pgMar, "bottom") || "1440")).toFixed(1)),
        left: Number(twipsToMm(Number(getAttr(pgMar, "left") || "1440")).toFixed(1)),
        footer: Number(twipsToMm(Number(getAttr(pgMar, "footer") || "720")).toFixed(1)),
        header: Number(twipsToMm(Number(getAttr(pgMar, "header") || "720")).toFixed(1)),
        gutter: Number(twipsToMm(Number(getAttr(pgMar, "gutter") || "0")).toFixed(1)),
      };
    }

    ooxmlTables = extractOoxmlTablesMeta(xml);
  }

  let hasActualFooter = false;
  let hasPageNumberField = false;
  let footerText = "";
  const footerEntries = Object.keys(zip.files).filter((k) =>
    /^word\/footer\d*\.xml$/i.test(k)
  );
  for (const entry of footerEntries) {
    try {
      const fXml = await zip.files[entry].async("string");
      const parser = new DOMParser();
      const doc = parser.parseFromString(fXml, "application/xml");
      const textParts = getElementsByLocalName(doc, "t")
        .map((t) => t.textContent || "")
        .join("")
        .trim();
      const instrText = getElementsByLocalName(doc, "instrText")
        .map((t) => t.textContent || "")
        .join(" ");
      const fldSimple = getElementsByLocalName(doc, "fldSimple")
        .map((f) => getAttr(f, "instr") || "")
        .join(" ");
      const combinedField = `${instrText} ${fldSimple}`.toUpperCase();

      if (/\bPAGE\b/.test(combinedField)) {
        hasActualFooter = true;
        hasPageNumberField = true;
      }
      if (textParts.length > 0) {
        hasActualFooter = true;
        if (!footerText) footerText = textParts;
      }
    } catch {
    }
  }

  let hasActualHeader = false;
  let headerText = "";
  const headerEntries = Object.keys(zip.files).filter((k) =>
    /^word\/header\d*\.xml$/i.test(k)
  );
  for (const entry of headerEntries) {
    try {
      const hXml = await zip.files[entry].async("string");
      const parser = new DOMParser();
      const doc = parser.parseFromString(hXml, "application/xml");
      const textParts = getElementsByLocalName(doc, "t")
        .map((t) => t.textContent || "")
        .join("")
        .trim();
      if (textParts.length > 0) {
        hasActualHeader = true;
        if (!headerText) headerText = textParts;
      }
    } catch {
    }
  }

  let lowResMediaCount = 0;
  const mediaEntries = Object.keys(zip.files).filter((k) =>
    /^word\/media\/.*\.(png|jpg|jpeg|webp)$/i.test(k)
  );
  for (const entry of mediaEntries.slice(0, 12)) {
    try {
      const blob = await zip.files[entry].async("blob");
      const bmp = await createImageBitmap(blob);
      if (bmp.width < 600 || bmp.height < 400) lowResMediaCount++;
      bmp.close();
    } catch {
    }
  }

  const htmlResult = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      convertImage: mammoth.images.imgElement(async (image) => {
        const base64 = await image.read("base64");
        return {
          src: `data:${image.contentType || "image/png"};base64,${base64}`,
        };
      }),
    }
  );

  let blocks = parseHtmlToBlocks(htmlResult.value, ooxmlTables);

  if (blocks.length === 0) {
    const rawText = await mammoth.extractRawText({ arrayBuffer });
    blocks = rawText.value
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ type: "paragraph" as const, runs: [{ text: line }] }));
  }

  return {
    widthMm,
    heightMm,
    orientation,
    marginsMm,
    hasActualFooter,
    hasPageNumberField,
    footerText,
    hasActualHeader,
    headerText,
    lowResMediaCount,
    blocks,
  };
}

interface StyledSegment {
  text: string;
  bold?: boolean;
  italic?: boolean;
  isLink?: boolean;
  isCode?: boolean;
  width: number;
}

function makeCanvasFont(
  sizePx: number,
  style: { bold?: boolean; italic?: boolean; isCode?: boolean }
): string {
  const weight = style.bold ? "700" : "400";
  const slant = style.italic ? "italic " : "";
  const family = style.isCode
    ? "ui-monospace, SFMono-Regular, Consolas, monospace"
    : "Calibri, 'Segoe UI', Inter, Arial, sans-serif";
  return `${slant}${weight} ${sizePx.toFixed(1)}px ${family}`;
}

function wrapRunsForCanvas(
  ctx: CanvasRenderingContext2D,
  runs: DocxTextRun[],
  maxWidthPx: number,
  fontSizePx: number
): StyledSegment[][] {
  const lines: StyledSegment[][] = [];
  let currentLine: StyledSegment[] = [];
  let currentWidth = 0;

  const pushLine = () => {
    lines.push(currentLine);
    currentLine = [];
    currentWidth = 0;
  };

  for (const run of runs) {
    if (run.text === "\n") {
      pushLine();
      continue;
    }

    ctx.font = makeCanvasFont(fontSizePx, run);
    const tokens = run.text.split(/(\s+)/).filter((t) => t.length > 0);

    for (const token of tokens) {
      const isSpace = /^\s+$/.test(token);
      if (isSpace && currentLine.length === 0) continue;

      const tokenW = ctx.measureText(token).width;

      if (currentWidth + tokenW <= maxWidthPx) {
        currentLine.push({
          text: token,
          bold: run.bold,
          italic: run.italic,
          isLink: run.isLink,
          isCode: run.isCode,
          width: tokenW,
        });
        currentWidth += tokenW;
      } else if (tokenW <= maxWidthPx) {
        if (currentLine.length > 0) pushLine();
        if (!isSpace) {
          currentLine.push({
            text: token,
            bold: run.bold,
            italic: run.italic,
            isLink: run.isLink,
            isCode: run.isCode,
            width: tokenW,
          });
          currentWidth = tokenW;
        }
      } else {
        let chunk = "";
        for (const ch of token) {
          const nextChunk = chunk + ch;
          const nextW = ctx.measureText(nextChunk).width;
          if (currentWidth + nextW > maxWidthPx && (chunk.length > 0 || currentLine.length > 0)) {
            if (chunk.length > 0) {
              const cw = ctx.measureText(chunk).width;
              currentLine.push({
                text: chunk,
                bold: run.bold,
                italic: run.italic,
                isLink: run.isLink,
                isCode: run.isCode,
                width: cw,
              });
            }
            pushLine();
            chunk = ch;
          } else {
            chunk = nextChunk;
          }
        }
        if (chunk.length > 0) {
          const cw = ctx.measureText(chunk).width;
          currentLine.push({
            text: chunk,
            bold: run.bold,
            italic: run.italic,
            isLink: run.isLink,
            isCode: run.isCode,
            width: cw,
          });
          currentWidth += cw;
        }
      }
    }
  }

  if (currentLine.length > 0 || lines.length === 0) {
    lines.push(currentLine);
  }
  return lines;
}

function drawStyledLine(
  ctx: CanvasRenderingContext2D,
  line: StyledSegment[],
  x: number,
  baselineY: number,
  fontSizePx: number,
  defaultColor: string
) {
  let cursorX = x;
  for (const seg of line) {
    ctx.font = makeCanvasFont(fontSizePx, seg);
    ctx.fillStyle = seg.isLink ? "#1d4ed8" : defaultColor;
    ctx.fillText(seg.text, cursorX, baselineY);
    if (seg.isLink) {
      ctx.strokeStyle = "#1d4ed8";
      ctx.lineWidth = Math.max(0.8, fontSizePx * 0.06);
      ctx.beginPath();
      ctx.moveTo(cursorX, baselineY + 1.5);
      ctx.lineTo(cursorX + seg.width, baselineY + 1.5);
      ctx.stroke();
    }
    cursorX += seg.width;
  }
}

async function loadDataUrlImage(dataUrl: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function renderDocxToCanvases(
  parsed: ParsedDocxDocument,
  pxScale = 4.6,
  maxPages = 30,
  rawArrayBuffer?: ArrayBuffer
): Promise<RenderedDocxPage[]> {
  if (rawArrayBuffer && typeof window !== "undefined" && typeof document !== "undefined") {
    try {
      const realPages = await renderRealDocxWithPreview(
        rawArrayBuffer,
        parsed,
        maxPages,
        pxScale >= 5 ? 2.1 : 1.75
      );
      if (realPages.length > 0) {
        return realPages;
      }
    } catch (err) {
      console.warn("docx-preview render fallback triggered:", err);
    }
  }

  return renderDocxFallbackCanvas(parsed, pxScale, maxPages);
}

function waitAnimationFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    let remaining = count;
    const step = () => {
      remaining--;
      if (remaining <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

async function waitForImagesLoaded(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const done = () => resolve();
        img.addEventListener("load", done, { once: true });
        img.addEventListener("error", done, { once: true });
        setTimeout(done, 1500);
      });
    })
  );
}

function createClonedPageShell(
  sourceSection: HTMLElement,
  pageWPx: number,
  pageHPx: number
): { section: HTMLElement; article: HTMLElement } {
  const sec = document.createElement("section");
  sec.className = sourceSection.className;
  sec.style.cssText = sourceSection.style.cssText;
  sec.style.width = `${pageWPx}px`;
  sec.style.minHeight = `${pageHPx}px`;
  sec.style.maxWidth = `${pageWPx}px`;
  sec.style.boxSizing = "border-box";
  sec.style.background = "#ffffff";
  sec.style.boxShadow = "none";
  sec.style.margin = "0";
  sec.style.position = "relative";

  const header = sourceSection.querySelector(":scope > header");
  if (header) {
    sec.appendChild(header.cloneNode(true));
  }

  const article = document.createElement("article");
  const srcArticle = sourceSection.querySelector(":scope > article");
  if (srcArticle) {
    article.className = srcArticle.className;
    article.style.cssText = (srcArticle as HTMLElement).style.cssText;
  }
  sec.appendChild(article);

  const footer = sourceSection.querySelector(":scope > footer");
  if (footer) {
    sec.appendChild(footer.cloneNode(true));
  }

  return { section: sec, article };
}

function paginateOversizedSection(
  sourceSection: HTMLElement,
  hostContainer: HTMLElement,
  pageWPx: number,
  pageHPx: number,
  remainingPageBudget: number
): HTMLElement[] {
  const srcArticle = sourceSection.querySelector(":scope > article") as HTMLElement | null;
  if (!srcArticle) return [sourceSection];

  const children = Array.from(srcArticle.children) as HTMLElement[];
  if (children.length === 0) return [sourceSection];

  const paginatedSections: HTMLElement[] = [];

  const startPage = () => {
    const shell = createClonedPageShell(sourceSection, pageWPx, pageHPx);
    hostContainer.appendChild(shell.section);
    paginatedSections.push(shell.section);
    return shell;
  };

  let current = startPage();

  const overflowsPage = () => current.section.scrollHeight > pageHPx + 2;

  for (const child of children) {
    if (paginatedSections.length > remainingPageBudget) break;

    const cloned = child.cloneNode(true) as HTMLElement;
    current.article.appendChild(cloned);

    if (!overflowsPage()) {
      continue;
    }

    current.article.removeChild(cloned);

    const isTable = child.tagName.toLowerCase() === "table";
    if (isTable) {
      const thead = child.querySelector(":scope > thead");
      const colgroup = child.querySelector(":scope > colgroup");
      const bodyRows = Array.from(
        child.querySelectorAll(":scope > tbody > tr, :scope > tr")
      ) as HTMLTableRowElement[];

      if (bodyRows.length > 1) {
        const makeTableShell = (includeThead: boolean) => {
          const tbl = document.createElement("table");
          tbl.className = child.className;
          tbl.style.cssText = child.style.cssText;
          if (colgroup) tbl.appendChild(colgroup.cloneNode(true));
          if (includeThead && thead) tbl.appendChild(thead.cloneNode(true));
          const tb = document.createElement("tbody");
          tbl.appendChild(tb);
          return { tbl, tb };
        };

        let activeTbl = makeTableShell(true);
        current.article.appendChild(activeTbl.tbl);

        for (let rIdx = 0; rIdx < bodyRows.length; rIdx++) {
          const rowClone = bodyRows[rIdx].cloneNode(true) as HTMLTableRowElement;
          activeTbl.tb.appendChild(rowClone);

          if (overflowsPage()) {
            activeTbl.tb.removeChild(rowClone);
            const hasRowsInThisTable = activeTbl.tb.children.length > 0;
            const hasOtherContentOnPage = current.article.children.length > 1;

            if (!hasRowsInThisTable && !hasOtherContentOnPage) {
              activeTbl.tb.appendChild(rowClone);
              continue;
            }

            if (!hasRowsInThisTable) {
              current.article.removeChild(activeTbl.tbl);
            }

            if (paginatedSections.length >= remainingPageBudget) break;
            current = startPage();
            activeTbl = makeTableShell(true);
            current.article.appendChild(activeTbl.tbl);
            activeTbl.tb.appendChild(rowClone);
          }
        }
        continue;
      }
    }

    if (current.article.children.length === 0) {
      current.article.appendChild(cloned);
    } else if (paginatedSections.length < remainingPageBudget) {
      current = startPage();
      current.article.appendChild(cloned);
    }
  }

  for (const sec of paginatedSections) {
    sec.style.height = `${pageHPx}px`;
    sec.style.maxHeight = `${pageHPx}px`;
    sec.style.overflow = "hidden";
  }

  return paginatedSections;
}

async function normalizeDocxBufferForAccuratePreview(
  arrayBuffer: ArrayBuffer
): Promise<ArrayBuffer> {
  try {
    const zip = await JSZip.loadAsync(arrayBuffer.slice(0));
    const stylesEntry = zip.file("word/styles.xml");
    if (!stylesEntry) return arrayBuffer;

    const stylesXmlText = await stylesEntry.async("string");
    const parser = new DOMParser();
    const xml = parser.parseFromString(stylesXmlText, "application/xml");
    if (xml.getElementsByTagName("parsererror").length > 0) {
      return arrayBuffer;
    }

    let modified = false;
    const styleNodes = getElementsByLocalName(xml, "style");
    for (const styleEl of styleNodes) {
      const styleType = (getAttr(styleEl, "type") || "").toLowerCase();
      if (styleType !== "paragraph") continue;

      const hasOwnRunProps = Array.from(styleEl.childNodes).some(
        (n) => n.nodeType === 1 && (n as Element).localName === "rPr"
      );
      if (!hasOwnRunProps) continue;

      const linkNodes = Array.from(styleEl.childNodes).filter(
        (n): n is Element => n.nodeType === 1 && (n as Element).localName === "link"
      );
      for (const linkEl of linkNodes) {
        styleEl.removeChild(linkEl);
        modified = true;
      }
    }

    if (zip.file("word/stylesWithEffects.xml")) {
      zip.remove("word/stylesWithEffects.xml");
      modified = true;
    }

    if (!modified) return arrayBuffer;

    const serializer = new XMLSerializer();
    const cleanedXml = serializer.serializeToString(xml);
    zip.file("word/styles.xml", cleanedXml);
    return await zip.generateAsync({ type: "arraybuffer" });
  } catch {
    return arrayBuffer;
  }
}

async function renderRealDocxWithPreview(
  arrayBuffer: ArrayBuffer,
  parsed: ParsedDocxDocument,
  maxPages: number,
  captureScale = 1.75
): Promise<RenderedDocxPage[]> {
  const { widthMm, heightMm } = parsed;
  const pageWPx = Math.max(240, Math.round((widthMm / 25.4) * 96));
  const pageHPx = Math.max(240, Math.round((heightMm / 25.4) * 96));
  const normalizedBuffer = await normalizeDocxBufferForAccuratePreview(arrayBuffer);

  const styleHost = document.createElement("div");
  styleHost.setAttribute("data-ppdocx-styles", "true");
  document.head.appendChild(styleHost);

  const overrideStyle = document.createElement("style");
  overrideStyle.textContent = `
    section.ppdocx {
      box-sizing: border-box !important;
      box-shadow: none !important;
      margin: 0 !important;
    }
    section.ppdocx table {
      border-collapse: collapse;
    }
    section.ppdocx img {
      max-width: 100%;
      height: auto;
    }
  `;
  styleHost.appendChild(overrideStyle);

  const host = document.createElement("div");
  host.style.cssText =
    "position:fixed;left:-120000px;top:0;width:auto;height:auto;pointer-events:none;z-index:-1;background:#ffffff;color:#000000;font-family:Calibri,'Segoe UI',Arial,sans-serif;line-height:normal;text-align:left;";
  document.body.appendChild(host);

  try {
    await renderDocxPreviewAsync(normalizedBuffer, host, styleHost, {
      className: "ppdocx",
      inWrapper: false,
      ignoreWidth: false,
      ignoreHeight: false,
      ignoreFonts: false,
      breakPages: true,
      ignoreLastRenderedPageBreak: false,
      useBase64URL: true,
      renderHeaders: true,
      renderFooters: true,
      renderFootnotes: true,
      renderEndnotes: true,
    });

    await waitForImagesLoaded(host);
    await waitAnimationFrames(2);

    const rawSections = Array.from(host.querySelectorAll("section.ppdocx")) as HTMLElement[];
    if (rawSections.length === 0) return [];

    const pageHost = document.createElement("div");
    pageHost.style.cssText =
      "position:fixed;left:-120000px;top:0;pointer-events:none;z-index:-1;background:#ffffff;";
    document.body.appendChild(pageHost);

    const finalSections: HTMLElement[] = [];
    try {
      for (const sec of rawSections) {
        if (finalSections.length >= maxPages) break;

        sec.style.width = `${pageWPx}px`;
        sec.style.maxWidth = `${pageWPx}px`;
        sec.style.minHeight = `${pageHPx}px`;

        if (sec.scrollHeight > pageHPx + 12) {
          const split = paginateOversizedSection(
            sec,
            pageHost,
            pageWPx,
            pageHPx,
            maxPages - finalSections.length
          );
          finalSections.push(...split);
        } else {
          sec.style.height = `${pageHPx}px`;
          sec.style.maxHeight = `${pageHPx}px`;
          sec.style.overflow = "hidden";
          finalSections.push(sec);
        }
      }

      await waitAnimationFrames(2);

      const rendered: RenderedDocxPage[] = [];
      for (let i = 0; i < finalSections.length; i++) {
        const sec = finalSections[i];
        const canvas = await domToCanvas(sec, {
          scale: captureScale,
          width: pageWPx,
          height: pageHPx,
          backgroundColor: "#ffffff",
        });

        rendered.push({
          pageNumber: i + 1,
          canvas,
          widthMm,
          heightMm,
        });
      }

      return rendered;
    } finally {
      pageHost.remove();
    }
  } finally {
    host.remove();
    styleHost.remove();
  }
}

async function renderDocxFallbackCanvas(
  parsed: ParsedDocxDocument,
  pxScale = 4.6,
  maxPages = 30
): Promise<RenderedDocxPage[]> {
  const { widthMm, heightMm, marginsMm, blocks } = parsed;
  const canvasW = Math.max(320, Math.round(widthMm * pxScale));
  const canvasH = Math.max(320, Math.round(heightMm * pxScale));

  const leftPx = (marginsMm.left + marginsMm.gutter) * pxScale;
  const rightPx = marginsMm.right * pxScale;
  const topPx = marginsMm.top * pxScale;
  const bottomPx = marginsMm.bottom * pxScale;
  const usableW = Math.max(120, canvasW - leftPx - rightPx);
  const bottomLimitY = canvasH - bottomPx;

  const ptToPx = (pt: number) => pt * 0.35278 * pxScale;
  const bodySize = ptToPx(10.5);
  const bodyLineH = bodySize * 1.42;
  const tableSize = ptToPx(9.5);
  const tableLineH = tableSize * 1.38;
  const cellPadX = 2.4 * pxScale;
  const cellPadY = 1.9 * pxScale;

  const imageCache = new Map<string, HTMLImageElement>();
  const imageUrls = Array.from(
    new Set(
      blocks
        .filter((b): b is Extract<DocxBlock, { type: "image" }> => b.type === "image")
        .map((b) => b.dataUrl)
    )
  );
  await Promise.all(
    imageUrls.map(async (url) => {
      const img = await loadDataUrlImage(url);
      if (img) imageCache.set(url, img);
    })
  );

  const pages: RenderedDocxPage[] = [];

  const createNewPage = () => {
    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";

    if (parsed.hasActualHeader && parsed.headerText) {
      const headerY = Math.max(topPx * 0.55, marginsMm.header * pxScale);
      ctx.fillStyle = "#64748b";
      ctx.font = makeCanvasFont(ptToPx(8.5), {});
      ctx.fillText(parsed.headerText.slice(0, 90), leftPx, headerY);
    }

    const pageObj: RenderedDocxPage = {
      pageNumber: pages.length + 1,
      canvas,
      widthMm,
      heightMm,
    };
    pages.push(pageObj);
    return { pageObj, ctx };
  };

  let active = createNewPage();
  let cursorY = topPx;

  const ensureSpace = (neededPx: number): boolean => {
    if (cursorY + neededPx <= bottomLimitY) return true;
    if (pages.length >= maxPages) return false;
    active = createNewPage();
    cursorY = topPx;
    return true;
  };

  const drawTableRow = (
    row: DocxTableRow,
    colWidthsPx: number[],
    hasBorders: boolean,
    isAlternateBodyRow: boolean
  ) => {
    const ctx = active.ctx;
    const cellLayouts: {
      x: number;
      w: number;
      lines: StyledSegment[][];
      cell: DocxTableCell;
    }[] = [];

    let colCursor = 0;
    let xCursor = leftPx;
    let maxRowH = tableLineH + cellPadY * 2;

    for (const cell of row.cells) {
      const span = Math.max(1, cell.colSpan);
      let cellW = 0;
      for (let s = 0; s < span; s++) {
        cellW += colWidthsPx[Math.min(colWidthsPx.length - 1, colCursor + s)] ?? 60;
      }
      const innerW = Math.max(24, cellW - cellPadX * 2);
      const lines = wrapRunsForCanvas(ctx, cell.runs, innerW, tableSize);
      const cellH = lines.length * tableLineH + cellPadY * 2;
      if (cellH > maxRowH) maxRowH = cellH;

      cellLayouts.push({ x: xCursor, w: cellW, lines, cell });
      xCursor += cellW;
      colCursor += span;
    }

    for (const layout of cellLayouts) {
      const fill = layout.cell.bgHex ?? "#ffffff";

      ctx.fillStyle = fill;
      ctx.fillRect(layout.x, cursorY, layout.w, maxRowH);

      if (hasBorders) {
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = Math.max(0.85, pxScale * 0.22);
        ctx.strokeRect(layout.x, cursorY, layout.w, maxRowH);
      }

      let lineY = cursorY + cellPadY + tableSize * 0.88;
      for (const line of layout.lines) {
        drawStyledLine(
          ctx,
          line,
          layout.x + cellPadX,
          lineY,
          tableSize,
          "#0f172a"
        );
        lineY += tableLineH;
      }
    }

    cursorY += maxRowH;
  };

  const measureTableRowHeight = (row: DocxTableRow, colWidthsPx: number[]): number => {
    const ctx = active.ctx;
    let colCursor = 0;
    let maxRowH = tableLineH + cellPadY * 2;
    for (const cell of row.cells) {
      const span = Math.max(1, cell.colSpan);
      let cellW = 0;
      for (let s = 0; s < span; s++) {
        cellW += colWidthsPx[Math.min(colWidthsPx.length - 1, colCursor + s)] ?? 60;
      }
      const innerW = Math.max(24, cellW - cellPadX * 2);
      const lines = wrapRunsForCanvas(ctx, cell.runs, innerW, tableSize);
      const cellH = lines.length * tableLineH + cellPadY * 2;
      if (cellH > maxRowH) maxRowH = cellH;
      colCursor += span;
    }
    return maxRowH;
  };

  for (const block of blocks) {
    if (pages.length > maxPages) break;

    if (block.type === "heading") {
      const headingPt =
        block.level === 1 ? 15.5 : block.level === 2 ? 13 : block.level === 3 ? 11.5 : 10.8;
      const hSize = ptToPx(headingPt);
      const hLineH = hSize * 1.35;
      const spaceBefore = cursorY > topPx + 2 ? ptToPx(block.level === 1 ? 8 : 6) : 0;
      const lines = wrapRunsForCanvas(active.ctx, block.runs, usableW, hSize);
      const totalH = spaceBefore + lines.length * hLineH + ptToPx(3);

      if (!ensureSpace(Math.min(totalH, hLineH * 2 + spaceBefore))) break;
      cursorY += cursorY > topPx + 2 ? spaceBefore : 0;

      for (const line of lines) {
        if (!ensureSpace(hLineH)) break;
        drawStyledLine(active.ctx, line, leftPx, cursorY + hSize * 0.88, hSize, "#0f172a");
        cursorY += hLineH;
      }
      cursorY += ptToPx(3.5);
      continue;
    }

    if (block.type === "paragraph") {
      const indentPx = (block.indentLevel ?? 0) * 5.2 * pxScale;
      const markerGap = block.listMarker ? 4.2 * pxScale : 0;
      const textX = leftPx + indentPx + markerGap;
      const availW = Math.max(80, usableW - indentPx - markerGap);
      const lines = wrapRunsForCanvas(active.ctx, block.runs, availW, bodySize);

      for (let i = 0; i < lines.length; i++) {
        if (!ensureSpace(bodyLineH)) break;
        const baselineY = cursorY + bodySize * 0.88;
        if (i === 0 && block.listMarker) {
          active.ctx.font = makeCanvasFont(bodySize, { bold: true });
          active.ctx.fillStyle = "#334155";
          active.ctx.fillText(block.listMarker, leftPx + indentPx, baselineY);
        }
        drawStyledLine(active.ctx, lines[i], textX, baselineY, bodySize, "#1e293b");
        cursorY += bodyLineH;
      }
      cursorY += block.listMarker ? ptToPx(2.5) : ptToPx(5);
      continue;
    }

    if (block.type === "table") {
      const colWidthsPx = block.colWidthRatios.map((r) => r * usableW);
      const headerRow = block.rows[0]?.isHeaderRow ? block.rows[0] : null;
      const spaceBefore = cursorY > topPx + 2 ? ptToPx(3) : 0;
      cursorY += spaceBefore;

      let bodyRowIdx = 0;
      for (let rIdx = 0; rIdx < block.rows.length; rIdx++) {
        const row = block.rows[rIdx];
        const rowH = measureTableRowHeight(row, colWidthsPx);

        if (cursorY + rowH > bottomLimitY && cursorY > topPx + 4) {
          if (pages.length >= maxPages) break;
          active = createNewPage();
          cursorY = topPx;
          if (headerRow && rIdx > 0) {
            drawTableRow(headerRow, colWidthsPx, block.hasBorders, false);
          }
        }

        drawTableRow(
          row,
          colWidthsPx,
          block.hasBorders,
          !row.isHeaderRow && bodyRowIdx % 2 === 1
        );
        if (!row.isHeaderRow) bodyRowIdx++;
      }
      cursorY += ptToPx(6.5);
      continue;
    }

    if (block.type === "image") {
      const img = imageCache.get(block.dataUrl);
      if (!img) continue;
      const maxImgW = usableW;
      const maxImgH = Math.max(120, (bottomLimitY - topPx) * 0.55);
      const scale = Math.min(1, maxImgW / img.naturalWidth, maxImgH / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;

      if (!ensureSpace(drawH + ptToPx(6))) break;
      active.ctx.drawImage(img, leftPx, cursorY, drawW, drawH);
      cursorY += drawH + ptToPx(6);
      continue;
    }

    if (block.type === "hr") {
      if (!ensureSpace(ptToPx(8))) break;
      active.ctx.strokeStyle = "#cbd5e1";
      active.ctx.lineWidth = Math.max(1, pxScale * 0.25);
      active.ctx.beginPath();
      active.ctx.moveTo(leftPx, cursorY + ptToPx(3));
      active.ctx.lineTo(leftPx + usableW, cursorY + ptToPx(3));
      active.ctx.stroke();
      cursorY += ptToPx(8);
    }
  }

  if (parsed.hasActualFooter) {
    const total = pages.length;
    pages.forEach((pg) => {
      const ctx = pg.canvas.getContext("2d")!;
      const footerY = canvasH - Math.max(4, marginsMm.footer) * pxScale;
      ctx.fillStyle = "#64748b";
      ctx.font = makeCanvasFont(ptToPx(8.5), {});
      ctx.textAlign = "center";
      const label = parsed.hasPageNumberField
        ? parsed.footerText
          ? `${parsed.footerText}  ·  ${pg.pageNumber} / ${total}`
          : `Page ${pg.pageNumber} of ${total}`
        : parsed.footerText;
      ctx.fillText(label.slice(0, 96), canvasW / 2, footerY);
      ctx.textAlign = "left";
    });
  }

  return pages;
}
