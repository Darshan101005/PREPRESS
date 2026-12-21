import {
  getBindingSpec,
  getPaperSpec,
  getPrinterSpec,
  PAPER_STOCKS,
  parsePageRange,
  PassportSheetId,
  PrintSettings,
} from "./print-standards";
import { AnalyzedPage, PreflightReport } from "./preflight-engine";

export type ValidationSeverity = "blocker" | "warning" | "info";

export interface ConfigValidationIssue {
  id: string;
  severity: ValidationSeverity;
  scope: "mode" | "printer-paper" | "stock" | "binding" | "duplex" | "passport" | "export";
  title: string;
  message: string;
  fixLabel?: string;
  fixPatch?: Partial<PrintSettings>;
}

export interface PassportSheetLayout {
  sheetId: PassportSheetId;
  label: string;
  sheetShortName: string;
  sheetWidthMm: number;
  sheetHeightMm: number;
  cols: number;
  rows: number;
  copies: number;
  gapXMm: number;
  gapYMm: number;
  marginTopMm: number;
  marginBottomMm: number;
  note: string;
  overscanWarning?: string;
}

export function getPassportSheetLayouts(passportSizeId: string): PassportSheetLayout[] {
  const isUs2x2 = passportSizeId === "photo-passport-us";

  if (isUs2x2) {
    return [
      {
        sheetId: "4x6",
        label: "4 × 6 in Sheet (6 copies · Exact 100%)",
        sheetShortName: "4×6 in",
        sheetWidthMm: 152.4,
        sheetHeightMm: 101.6,
        cols: 3,
        rows: 2,
        copies: 6,
        gapXMm: 0,
        gapYMm: 0,
        marginTopMm: 0,
        marginBottomMm: 0,
        note: "3 × 2 grid fits 6 US 2×2 in photos edge-to-edge on 4×6.",
        overscanWarning:
          "4×6 holds 6 US 2×2 in photos with 0 mm border. Request 'Actual Size / No Overscan' at the lab, or pick 5×7 (6 copies safe) / A4 (15 copies safe).",
      },
      {
        sheetId: "5x7",
        label: "5 × 7 in Sheet (6 copies · Safe Margin)",
        sheetShortName: "5×7 in",
        sheetWidthMm: 177.8,
        sheetHeightMm: 127.0,
        cols: 3,
        rows: 2,
        copies: 6,
        gapXMm: 3.0,
        gapYMm: 3.0,
        marginTopMm: 11.2,
        marginBottomMm: 11.2,
        note: "Safest photo-lab sheet for 6 US 2×2 in photos with 9.7–11.2 mm trim margins.",
      },
      {
        sheetId: "a4",
        label: "A4 Photo Sheet (15 copies · Home / Shop)",
        sheetShortName: "A4",
        sheetWidthMm: 210,
        sheetHeightMm: 297,
        cols: 3,
        rows: 5,
        copies: 15,
        gapXMm: 4.0,
        gapYMm: 3.0,
        marginTopMm: 13.0,
        marginBottomMm: 18.0,
        note: "Fits 15 US 2×2 in photos on A4 glossy paper while clearing home inkjet bottom rollers.",
      },
    ];
  }

  return [
    {
      sheetId: "4x6",
      label: "4 × 6 in Sheet (8 copies · Lab Standard)",
      sheetShortName: "4×6 in",
      sheetWidthMm: 152.4,
      sheetHeightMm: 101.6,
      cols: 4,
      rows: 2,
      copies: 8,
      gapXMm: 2.0,
      gapYMm: 3.0,
      marginTopMm: 4.3,
      marginBottomMm: 4.3,
      note: "Standard 4×6 photo kiosk grid (4 × 2 = 8 copies) clearing 2.5 mm minilab overscan.",
    },
    {
      sheetId: "5x7",
      label: "5 × 7 in Sheet (9 copies · Safe Margin)",
      sheetShortName: "5×7 in",
      sheetWidthMm: 127.0,
      sheetHeightMm: 177.8,
      cols: 3,
      rows: 3,
      copies: 9,
      gapXMm: 3.0,
      gapYMm: 3.0,
      marginTopMm: 18.4,
      marginBottomMm: 18.4,
      note: "3 × 3 grid with generous trim clearance for photo labs or home photo trays.",
    },
    {
      sheetId: "a4",
      label: "A4 Photo Sheet (25 copies · Home / Shop)",
      sheetShortName: "A4",
      sheetWidthMm: 210,
      sheetHeightMm: 297,
      cols: 5,
      rows: 5,
      copies: 25,
      gapXMm: 3.0,
      gapYMm: 3.0,
      marginTopMm: 18.0,
      marginBottomMm: 42.0,
      note: "5 × 5 grid on A4 glossy photo paper with 11.5 mm side margins and full 12.7 mm roller clearance. Print at 100% Actual Size.",
    },
  ];
}

export function getSelectedPassportLayout(
  passportSizeId: string,
  sheetId: PassportSheetId
): PassportSheetLayout {
  const layouts = getPassportSheetLayouts(passportSizeId);
  return layouts.find((l) => l.sheetId === sheetId) ?? layouts[0];
}

export interface PrintConfigValidation {
  isExportBlocked: boolean;
  isModeFileMismatch: boolean;
  blockers: ConfigValidationIssue[];
  warnings: ConfigValidationIssue[];
  infos: ConfigValidationIssue[];
  all: ConfigValidationIssue[];
  effectivePages: number;
  sheetsPerCopy: number;
  disabledBindings: Record<string, string>;
  duplexDisabledReason: string | null;
  book3dDisabledReason: string | null;
  allowedExportMode: "pdf" | "docx-to-pdf" | "photo-jpeg" | "photo-on-doc-pdf" | "blocked";
}

const HOME_A4_ONLY_PRINTERS = new Set([
  "hp-inkjet",
  "canon-inkjet",
  "epson-ecotank",
  "hp-laser",
]);

export function validatePrintConfiguration(
  report: PreflightReport | null,
  settings: PrintSettings,
  deletedPages: number[] = []
): PrintConfigValidation {
  const blockers: ConfigValidationIssue[] = [];
  const warnings: ConfigValidationIssue[] = [];
  const infos: ConfigValidationIssue[] = [];
  const disabledBindings: Record<string, string> = {};

  const paper = getPaperSpec(settings.paperSizeId);
  const printer = getPrinterSpec(settings.printerProfileId);
  const binding = getBindingSpec(settings.bindingId);
  const stock = PAPER_STOCKS.find((s) => s.id === settings.paperStockId) ?? PAPER_STOCKS[1];

  const totalPages = report?.totalPages ?? 1;
  const selectedRange = parsePageRange(settings.pageRange, totalPages);
  const deletedSet = new Set(deletedPages);
  const blankSet = new Set(
    settings.overlays.removeBlankPages ? report?.blankPages ?? [] : []
  );
  const activePages = selectedRange.filter((p) => !deletedSet.has(p) && !blankSet.has(p));
  const effectivePages = Math.max(0, activePages.length);
  const isDuplex = settings.duplexMode !== "single";
  const sheetsPerCopy = isDuplex ? Math.ceil(effectivePages / 2) : effectivePages;

  const isModeFileMismatch = Boolean(
    report && report.fileKind !== "image" && settings.mode === "photo"
  );

  if (isModeFileMismatch && report) {
    blockers.push({
      id: "mode-file-mismatch",
      severity: "blocker",
      scope: "mode",
      title: "Document loaded in Photo Lab",
      message: `You have a ${report.fileKind.toUpperCase()} document (${report.fileName}) loaded. Photo Lab tools (Passport sheets, Glossy finish, Photo DPI crop) only apply to image files (JPG, PNG, WebP). Upload a photo or switch back to Document Studio.`,
      fixLabel: "Switch back to Document Studio",
      fixPatch: {
        mode: "document",
        paperSizeId: "a4",
        paperStockId: "80gsm",
        printerProfileId: "universal-safe",
      },
    });
  }

  if (report && report.fileKind === "image" && settings.mode === "document") {
    infos.push({
      id: "image-in-doc-mode",
      severity: "info",
      scope: "mode",
      title: "Single photo on document paper",
      message: `Printing your image onto ${paper.shortName} document paper. Export generates a 1-page print-ready PDF with ${printer.shortName} safe margins.`,
      fixLabel: "Switch to Photo Lab",
      fixPatch: {
        mode: "photo",
        paperSizeId: "photo-4x6",
        paperStockId: "260gsm",
        printerProfileId: "photo-minilab",
        bindingId: "none",
      },
    });
  }

  if (report && effectivePages === 0) {
    blockers.push({
      id: "zero-pages-left",
      severity: "blocker",
      scope: "export",
      title: "No pages left to export",
      message:
        "Your current page range, deleted pages, and blank-page removal leave 0 pages to export. Clear the page range or restore deleted pages.",
      fixLabel: "Reset page range",
      fixPatch: { pageRange: "" },
    });
  }

  if (!isModeFileMismatch) {
    if (
      (settings.paperSizeId === "a3" || settings.paperSizeId === "photo-12x18") &&
      HOME_A4_ONLY_PRINTERS.has(settings.printerProfileId)
    ) {
      blockers.push({
        id: "large-sheet-on-a4-printer",
        severity: "blocker",
        scope: "printer-paper",
        title: `${paper.shortName} cannot feed into ${printer.shortName}`,
        message: `${printer.shortName} trays are limited to A4 / US Letter width (max 216 mm) and cannot physically feed ${paper.shortName} (${paper.widthMm} mm wide).`,
        fixLabel: "Switch to Copy Center Press",
        fixPatch: { printerProfileId: "college-copier" },
      });
    }

    if (settings.mode === "document" && settings.printerProfileId === "photo-minilab") {
      blockers.push({
        id: "doc-on-minilab",
        severity: "blocker",
        scope: "printer-paper",
        title: "Photo Minilab is for photo roll prints, not office documents",
        message:
          "Minilabs (Frontier / Noritsu) print 4×6, 5×7, and 8×10 photographic paper, not A4/Letter office documents.",
        fixLabel: "Switch to Safe Default (5 mm)",
        fixPatch: { printerProfileId: "universal-safe" },
      });
    }

    if (
      settings.paperSizeId === "legal" &&
      (settings.printerProfileId === "hp-inkjet" ||
        settings.printerProfileId === "canon-inkjet" ||
        settings.printerProfileId === "epson-ecotank")
    ) {
      warnings.push({
        id: "legal-on-home-inkjet",
        severity: "warning",
        scope: "printer-paper",
        title: "Verify rear/extended paper tray for US Legal",
        message:
          "US Legal (355.6 mm tall) requires extending the rear feed tray on most home inkjets.",
      });
    }
  }

  if (!isModeFileMismatch) {
    const isRcGlossPhoto = stock.id === "240gsm" || stock.id === "260gsm";
    const isHeavyCard = stock.gsm >= 240;

    if (isRcGlossPhoto && settings.printerProfileId === "hp-laser") {
      blockers.push({
        id: "rc-photo-on-laser",
        severity: "blocker",
        scope: "stock",
        title: "Never feed inkjet glossy photo paper into a Laser printer",
        message:
          "Resin-coated (RC) glossy photo paper can melt inside hot laser fuser rollers and permanently damage the printer. Use laser-rated paper or switch to an Inkjet / Photo Lab.",
        fixLabel: "Switch to 100 gsm Laser",
        fixPatch: { paperStockId: "100gsm" },
      });
    } else if (stock.gsm >= 300 && settings.printerProfileId === "hp-laser") {
      blockers.push({
        id: "heavy-card-on-laser",
        severity: "blocker",
        scope: "stock",
        title: "300 gsm exceeds standard office laser feed limit",
        message:
          "Most office laser printers jam above 220 gsm. Use 100–170 gsm or print on a Copy Center / Commercial Press.",
        fixLabel: "Switch to Copy Center Press",
        fixPatch: { printerProfileId: "college-copier" },
      });
    }

    if (isHeavyCard && isDuplex) {
      blockers.push({
        id: "heavy-stock-duplex",
        severity: "blocker",
        scope: "duplex",
        title: `${stock.gsm} gsm photo/card stock cannot auto-duplex`,
        message:
          "Photo papers and heavy card stocks are single-sided or too stiff for automatic duplex flip rollers.",
        fixLabel: "Switch to Single-Sided",
        fixPatch: { duplexMode: "single", duplex: false },
      });
    }

    if (settings.mode === "photo" && stock.gsm <= 130) {
      warnings.push({
        id: "plain-stock-for-photo",
        severity: "warning",
        scope: "stock",
        title: "Plain document stock selected for photo print",
        message:
          "Lightweight copy paper curls and washes out photographic blacks. Switch to 240–300 gsm Photo Stock.",
        fixLabel: "Switch to 260 gsm Photo",
        fixPatch: { paperStockId: "260gsm" },
      });
    }

    if (
      settings.mode === "document" &&
      stock.gsm <= 70 &&
      isDuplex &&
      report?.pages.some((p) => p.inkCoveragePercent > 24)
    ) {
      warnings.push({
        id: "70gsm-duplex-showthrough",
        severity: "warning",
        scope: "stock",
        title: "Show-through risk on 70 gsm double-sided paper",
        message:
          "Dense dark blocks or charts will show through the back of 70 gsm economy paper. Use 90–100 gsm for clean double-sided reading.",
        fixLabel: "Switch to 100 gsm Thesis",
        fixPatch: { paperStockId: "100gsm" },
      });
    }
  }

  const isSinglePageFile = effectivePages <= 1;
  if (sheetsPerCopy < 2) {
    const reason = "Needs 2+ physical sheets";
    disabledBindings["staple"] = reason;
    disabledBindings["spiral"] = reason;
    disabledBindings["comb"] = reason;
    disabledBindings["softbind"] = reason;
    disabledBindings["hardbind"] = reason;
    disabledBindings["saddle-stitch"] = "Needs 4+ pages (multiples of 4)";
  } else if (effectivePages < 4) {
    disabledBindings["saddle-stitch"] = "Needs 4+ pages (folded booklet)";
  }

  if (settings.mode === "document" && !isModeFileMismatch && settings.bindingId !== "none") {
    if (disabledBindings[settings.bindingId]) {
      blockers.push({
        id: "binding-too-few-sheets",
        severity: "blocker",
        scope: "binding",
        title: `${binding.shortName} is not valid for ${sheetsPerCopy} sheet(s)`,
        message: `${binding.shortName} requires at least ${
          settings.bindingId === "saddle-stitch" ? "4 pages (folded)" : "2 physical sheets"
        }. Switch to No Binding (loose sheet).`,
        fixLabel: "Set No Binding",
        fixPatch: { bindingId: "none", bindingMarginMm: 0 },
      });
    } else {
      if (settings.bindingId === "saddle-stitch") {
        if (!isDuplex) {
          blockers.push({
            id: "saddle-needs-duplex",
            severity: "blocker",
            scope: "binding",
            title: "Booklet fold (Saddle-Stitch) must be double-sided",
            message:
              "Folded booklets print on both sides of each nested sheet. Enable Double-Sided printing.",
            fixLabel: "Enable Double-Sided",
            fixPatch: { duplexMode: "duplex-long", duplex: true },
          });
        }
        if (stock.gsm >= 170) {
          blockers.push({
            id: "saddle-heavy-stock",
            severity: "blocker",
            scope: "binding",
            title: `${stock.gsm} gsm is too thick to saddle-stitch fold`,
            message:
              "Heavy stock cracks and bulges along the center fold. Use 80–130 gsm text paper for folded booklets.",
            fixLabel: "Switch to 100 gsm",
            fixPatch: { paperStockId: "100gsm" },
          });
        }
        if (effectivePages >= 4 && effectivePages % 4 !== 0) {
          const pad = 4 - (effectivePages % 4);
          warnings.push({
            id: "saddle-rule-of-4",
            severity: "warning",
            scope: "binding",
            title: `Booklet page count (${effectivePages}) is not a multiple of 4`,
            message: `Saddle-stitch booklets fold in multiples of 4 pages. Your print shop will pad ${pad} blank back page${
              pad > 1 ? "s" : ""
            } unless you adjust to ${effectivePages + pad} pages.`,
          });
        }
        if (effectivePages > 64) {
          warnings.push({
            id: "saddle-too-thick",
            severity: "warning",
            scope: "binding",
            title: `${effectivePages} pages is too thick for Saddle-Stitch`,
            message:
              "Booklets over 64 pages suffer heavy center fold creep and will not lie flat. Switch to Soft Binding or Spiral.",
            fixLabel: "Switch to Soft Binding",
            fixPatch: { bindingId: "softbind", bindingMarginMm: 18 },
          });
        }
      }

      if (settings.bindingId === "softbind" && sheetsPerCopy < 12) {
        warnings.push({
          id: "softbind-thin-spine",
          severity: "warning",
          scope: "binding",
          title: `Only ${sheetsPerCopy} sheets — too thin for glued Soft Binding`,
          message:
            "Thermal/perfect-bound glued spines need roughly 12+ physical sheets (~1.5–2 mm spine) to hold cleanly. Spiral or Staple works better for slim reports.",
          fixLabel: "Switch to Spiral Binding",
          fixPatch: { bindingId: "spiral", bindingMarginMm: 15 },
        });
      }

      if (settings.bindingId === "hardbind" && sheetsPerCopy < 16) {
        warnings.push({
          id: "hardbind-thin-spine",
          severity: "warning",
          scope: "binding",
          title: `Only ${sheetsPerCopy} sheets — very thin for Hard Binding`,
          message:
            "Hardcover case binding typically expects 16+ sheets (~2.5 mm+ spine). Consider Spiral Binding for thin reports.",
          fixLabel: "Switch to Spiral Binding",
          fixPatch: { bindingId: "spiral", bindingMarginMm: 15 },
        });
      }

      if (settings.bindingId === "staple" && sheetsPerCopy > 35) {
        warnings.push({
          id: "staple-too-thick",
          severity: "warning",
          scope: "binding",
          title: `${sheetsPerCopy} sheets exceeds standard stapler capacity`,
          message:
            "Standard desk staplers bend past ~30 sheets. Switch to Spiral or Comb binding.",
          fixLabel: "Switch to Spiral",
          fixPatch: { bindingId: "spiral", bindingMarginMm: 15 },
        });
      }
    }
  }

  const duplexDisabledReason =
    isSinglePageFile
      ? "Single-page file has no back side"
      : settings.printerProfileId === "photo-minilab"
        ? "Photo minilabs are single-sided only"
        : null;

  if (settings.mode === "document" && !isModeFileMismatch && isDuplex) {
    if (isSinglePageFile) {
      warnings.push({
        id: "duplex-single-page",
        severity: "warning",
        scope: "duplex",
        title: "Double-sided selected on a 1-page file",
        message: "A single-page document has no back side to print.",
        fixLabel: "Switch to Single-Sided",
        fixPatch: { duplexMode: "single", duplex: false },
      });
    } else {
      const middleBlanks = (report?.blankPages ?? []).filter(
        (p) => p < totalPages && !deletedSet.has(p) && selectedRange.includes(p)
      );
      if (settings.overlays.removeBlankPages && middleBlanks.length > 0) {
        warnings.push({
          id: "duplex-blank-parity-shift",
          severity: "warning",
          scope: "duplex",
          title: `Removing blank page ${middleBlanks.join(", ")} shifts duplex pairings`,
          message: `Stripping blank page(s) ${middleBlanks.join(", ")} in Double-Sided mode shifts all following front/back page faces and mirrored binding gutters.`,
          fixLabel: "Keep blank pages",
          fixPatch: {
            overlays: {
              ...settings.overlays,
              removeBlankPages: false,
            },
          },
        });
      }
      if (settings.bindingId !== "none") {
        const isPortrait = settings.orientation === "portrait";
        const isSideBind = settings.bindingSide === "left" || settings.bindingSide === "right";

        if (isPortrait && isSideBind && settings.duplexMode === "duplex-short") {
          warnings.push({
            id: "duplex-flip-upside-down",
            severity: "warning",
            scope: "duplex",
            title: "Back pages will print UPSIDE DOWN",
            message:
              "Portrait pages bound on the left/right must use 'Flip on Long Edge' (2-Side L), not Short Edge.",
            fixLabel: "Fix to Long Edge",
            fixPatch: { duplexMode: "duplex-long", duplex: true },
          });
        } else if (isPortrait && settings.bindingSide === "top" && settings.duplexMode === "duplex-long") {
          warnings.push({
            id: "duplex-top-upside-down",
            severity: "warning",
            scope: "duplex",
            title: "Top-bound portrait back pages will print UPSIDE DOWN",
            message:
              "Top-bound portrait flip pads must use 'Flip on Short Edge' (2-Side S).",
            fixLabel: "Fix to Short Edge",
            fixPatch: { duplexMode: "duplex-short", duplex: true },
          });
        } else if (!isPortrait && isSideBind && settings.duplexMode === "duplex-long") {
          warnings.push({
            id: "duplex-land-upside-down",
            severity: "warning",
            scope: "duplex",
            title: "Landscape side-bound back pages will print UPSIDE DOWN",
            message:
              "On Landscape sheets, the left/right edge is the SHORT edge — switch to 'Flip on Short Edge' (2-Side S).",
            fixLabel: "Fix to Short Edge",
            fixPatch: { duplexMode: "duplex-short", duplex: true },
          });
        }
      }
    }
  }

  if (
    !isModeFileMismatch &&
    settings.mode === "photo" &&
    settings.paperSizeId.startsWith("photo-passport")
  ) {
    const layout = getSelectedPassportLayout(settings.paperSizeId, settings.passportSheetId);
    if (layout.overscanWarning) {
      warnings.push({
        id: "passport-us-4x6-zero-margin",
        severity: "warning",
        scope: "passport",
        title: "0 mm outer margin on 4×6 US Passport 6-Up",
        message: layout.overscanWarning,
        fixLabel: "Switch to 5×7 Safe Sheet",
        fixPatch: { passportSheetId: "5x7" },
      });
    }
  }

  const book3dDisabledReason =
    report?.fileKind === "image"
      ? "3D Book is for multi-page documents"
      : null;

  let allowedExportMode: PrintConfigValidation["allowedExportMode"] = "pdf";
  if (blockers.length > 0) {
    allowedExportMode = "blocked";
  } else if (report?.fileKind === "docx") {
    allowedExportMode = "docx-to-pdf";
  } else if (report?.fileKind === "image") {
    allowedExportMode = settings.mode === "photo" ? "photo-jpeg" : "photo-on-doc-pdf";
  }

  return {
    isExportBlocked: blockers.length > 0,
    isModeFileMismatch,
    blockers,
    warnings,
    infos,
    all: [...blockers, ...warnings, ...infos],
    effectivePages,
    sheetsPerCopy,
    disabledBindings,
    duplexDisabledReason,
    book3dDisabledReason,
    allowedExportMode,
  };
}

const DOCUMENT_WIDE_CATEGORIES = new Set([
  "color",
  "fonts",
  "paper-size",
  "packaging",
  "ink",
  "blank",
]);

export function getUnifiedPageStatus(
  page: AnalyzedPage,
  report: PreflightReport,
  validation: PrintConfigValidation
): {
  status: "danger" | "warn" | "blank" | "safe";
  issueCount: number;
  headline: string;
} {
  if (page.isBlank) {
    return { status: "blank", issueCount: 0, headline: `Page ${page.pageNumber} is blank` };
  }

  const pageScopedIssues = report.issues.filter(
    (iss) =>
      iss.severity !== "pass" &&
      iss.severity !== "tip" &&
      !DOCUMENT_WIDE_CATEGORIES.has(iss.category) &&
      iss.affectedPages.includes(page.pageNumber)
  );

  const hasBlocker = validation.blockers.length > 0;
  const hasCriticalHit = page.hits.some((h) => h.severity === "critical");
  const hasCriticalIssue = pageScopedIssues.some((i) => i.severity === "critical");
  const hasWarnHit = page.hits.length > 0;
  const hasWarnIssue = pageScopedIssues.some((i) => i.severity === "warning");

  const totalCount =
    page.hits.length +
    pageScopedIssues.length +
    validation.blockers.length;

  if (hasBlocker || hasCriticalHit || hasCriticalIssue) {
    const firstTitle =
      validation.blockers[0]?.title ??
      pageScopedIssues.find((i) => i.severity === "critical")?.title ??
      page.hits[0]?.label ??
      `${totalCount} critical risk(s)`;
    return { status: "danger", issueCount: totalCount, headline: firstTitle };
  }

  if (hasWarnHit || hasWarnIssue) {
    const firstTitle =
      pageScopedIssues[0]?.title ??
      page.hits[0]?.label ??
      `${totalCount} warning(s)`;
    return { status: "warn", issueCount: totalCount, headline: firstTitle };
  }

  return {
    status: "safe",
    issueCount: 0,
    headline: `Page ${page.pageNumber} safe`,
  };
}
