export type PrintMode = "document" | "photo";
export type PaperCategory = "document" | "photo";
export type ScaleMode = "actual" | "fit" | "fill";
export type DuplexMode = "single" | "duplex-long" | "duplex-short";
export type BindingSide = "left" | "top" | "right";
export type CurrencyCode = "INR" | "USD";

export interface PaperSizeSpec {
  id: string;
  name: string;
  shortName: string;
  category: PaperCategory;
  widthMm: number;
  heightMm: number;
  aspectRatio: number;
  region: string;
  description: string;
}

export interface PrinterProfileSpec {
  id: string;
  name: string;
  shortName: string;
  category: "universal" | "home" | "office" | "shop" | "photolab" | "plotter" | "custom";
  isDefault?: boolean;
  examples: string;
  hardwareMarginMm: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  recommendedSafeMarginMm: number;
  requiresBleedMm: number;
  minRecommendedDpi: number;
  optimalDpi: number;
  duplexShiftToleranceMm: number;
  notes: string;
}

export interface BindingProfileSpec {
  id: string;
  name: string;
  shortName: string;
  gutterMm: number;
  holeZoneMm: number;
  recommendedEdge: "left" | "top" | "corner";
  visualType: "none" | "staple" | "spiral" | "comb" | "softbind" | "hardbind" | "ring" | "saddle";
  defaultCostInr: number;
  description: string;
  bestFor: string;
}

export interface OverlayToggles {
  showRedZone: boolean;
  showBindingStrip: boolean;
  showSafeArea: boolean;
  showHolesStaples: boolean;
  showGutterShadow: boolean;
  showRulerGuides: boolean;
  removeBlankPages: boolean;
}

export interface PrintSettings {
  mode: PrintMode;
  paperSizeId: string;
  orientation: "portrait" | "landscape";
  printerProfileId: string;
  customMarginsMm: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  scaleMode: ScaleMode;
  colorMode: "color" | "bw";
  duplexMode: DuplexMode;
  bindingId: string;
  bindingSide: BindingSide;
  bindingMarginMm: number;
  spiralHoleDistMm: number;
  spiralHoleSizeMm: number;
  includeBleedMarks: boolean;
  photoFitMode: "fill-crop" | "fit-border";
  pageRange: string;
  copies: number;
  currency: CurrencyCode;
  bwCostPerPage: number;
  colorCostPerPage: number;
  bindingCostPerCopy: number;
  overlays: OverlayToggles;
  // Backwards-compatible computed convenience mirrors
  duplex: boolean;
  grayscalePreview: boolean;
}

export interface UseCasePreset {
  id: string;
  label: string;
  subtitle: string;
  patch: Partial<PrintSettings>;
}

export const PAPER_SIZES: PaperSizeSpec[] = [
  {
    id: "a4",
    name: "ISO A4 (210 × 297 mm)",
    shortName: "A4",
    category: "document",
    widthMm: 210,
    heightMm: 297,
    aspectRatio: 210 / 297,
    region: "International, India, Europe, UK",
    description: "Standard academic, office, and print shop sheet worldwide.",
  },
  {
    id: "letter",
    name: "US Letter (215.9 × 279.4 mm)",
    shortName: "US Letter",
    category: "document",
    widthMm: 215.9,
    heightMm: 279.4,
    aspectRatio: 215.9 / 279.4,
    region: "United States, Canada",
    description: "North American office standard (8.5 × 11 in). Shorter and wider than A4.",
  },
  {
    id: "legal",
    name: "US Legal (215.9 × 355.6 mm)",
    shortName: "US Legal",
    category: "document",
    widthMm: 215.9,
    heightMm: 355.6,
    aspectRatio: 215.9 / 355.6,
    region: "Legal & Contracts",
    description: "Extended vertical sheet (8.5 × 14 in) for contracts.",
  },
  {
    id: "a3",
    name: "ISO A3 (297 × 420 mm)",
    shortName: "A3",
    category: "document",
    widthMm: 297,
    heightMm: 420,
    aspectRatio: 297 / 420,
    region: "Posters, Diagrams, CAD",
    description: "Double the area of A4. Ideal for posters and architectural sheets.",
  },
  {
    id: "a5",
    name: "ISO A5 (148 × 210 mm)",
    shortName: "A5",
    category: "document",
    widthMm: 148,
    heightMm: 210,
    aspectRatio: 148 / 210,
    region: "Booklets & Flyers",
    description: "Half of A4. Popular for handbooks, zines, and folded booklets.",
  },
  {
    id: "b5",
    name: "ISO B5 (176 × 250 mm)",
    shortName: "B5",
    category: "document",
    widthMm: 176,
    heightMm: 250,
    aspectRatio: 176 / 250,
    region: "Academic Journals",
    description: "Compact book format used for dissertations and study guides.",
  },
  {
    id: "photo-4x6",
    name: "4 × 6 in (101.6 × 152.4 mm)",
    shortName: "4 × 6 in",
    category: "photo",
    widthMm: 101.6,
    heightMm: 152.4,
    aspectRatio: 4 / 6,
    region: "Standard Photo Lab",
    description: "Classic 3:2 DSLR and photolab album print (10 × 15 cm).",
  },
  {
    id: "photo-5x7",
    name: "5 × 7 in (127 × 177.8 mm)",
    shortName: "5 × 7 in",
    category: "photo",
    widthMm: 127,
    heightMm: 177.8,
    aspectRatio: 5 / 7,
    region: "Framed Portraits",
    description: "Tabletop frame size, slightly wider than 4 × 6.",
  },
  {
    id: "photo-6x8",
    name: "6 × 8 in (152.4 × 203.2 mm)",
    shortName: "6 × 8 in",
    category: "photo",
    widthMm: 152.4,
    heightMm: 203.2,
    aspectRatio: 6 / 8,
    region: "Smartphone 4:3 Native",
    description: "Matches most smartphone cameras (4:3) with minimal edge cropping.",
  },
  {
    id: "photo-8x10",
    name: "8 × 10 in (203.2 × 254 mm)",
    shortName: "8 × 10 in",
    category: "photo",
    widthMm: 203.2,
    heightMm: 254,
    aspectRatio: 8 / 10,
    region: "Studio Wall Print",
    description: "Gallery 4:5 portrait ratio. Crops heavily on wide 16:9 photos.",
  },
  {
    id: "photo-passport-intl",
    name: "Passport 35 × 45 mm",
    shortName: "Passport (35×45)",
    category: "photo",
    widthMm: 35,
    heightMm: 45,
    aspectRatio: 35 / 45,
    region: "India, UK, EU, Schengen",
    description: "Official international passport and visa print dimensions.",
  },
  {
    id: "photo-passport-us",
    name: "US Passport 2 × 2 in (50.8 × 50.8 mm)",
    shortName: "US Passport (2×2)",
    category: "photo",
    widthMm: 50.8,
    heightMm: 50.8,
    aspectRatio: 1,
    region: "United States",
    description: "Square 50.8 × 50.8 mm biometric ID print standard.",
  },
  {
    id: "photo-12x18",
    name: "12 × 18 in Poster (304.8 × 457.2 mm)",
    shortName: "12 × 18 Poster",
    category: "photo",
    widthMm: 304.8,
    heightMm: 457.2,
    aspectRatio: 12 / 18,
    region: "Large Photo Lab Print",
    description: "Photographic poster requiring high native megapixel resolution.",
  },
];

export const PRINTER_PROFILES: PrinterProfileSpec[] = [
  {
    id: "universal-safe",
    name: "Print Shop / Unknown (Safe 5 mm Default)",
    shortName: "Safe Default (5 mm)",
    category: "universal",
    isDefault: true,
    examples: "Safe across 98% of home, college, and local copy shop printers",
    hardwareMarginMm: { top: 5, right: 5, bottom: 12, left: 5 },
    recommendedSafeMarginMm: 14,
    requiresBleedMm: 0,
    minRecommendedDpi: 200,
    optimalDpi: 300,
    duplexShiftToleranceMm: 2,
    notes: "Protects side edges (5 mm) and inkjet trailing roller grip (12 mm).",
  },
  {
    id: "hp-inkjet",
    name: "HP Inkjet (DeskJet / Smart Tank)",
    shortName: "HP Inkjet",
    category: "home",
    examples: "HP DeskJet 2700, Smart Tank 580, Envy Series",
    hardwareMarginMm: { top: 3.5, right: 3.5, bottom: 12.7, left: 3.5 },
    recommendedSafeMarginMm: 14,
    requiresBleedMm: 0,
    minRecommendedDpi: 200,
    optimalDpi: 300,
    duplexShiftToleranceMm: 2.5,
    notes: "HP consumer inkjets clamp the bottom 12.7 mm (0.5 in), often slicing page numbers.",
  },
  {
    id: "canon-inkjet",
    name: "Canon Inkjet (PIXMA / G-Series)",
    shortName: "Canon PIXMA",
    category: "home",
    examples: "Canon PIXMA G2010, G3000, TS Series",
    hardwareMarginMm: { top: 3, right: 3.4, bottom: 5, left: 3.4 },
    recommendedSafeMarginMm: 12,
    requiresBleedMm: 0,
    minRecommendedDpi: 200,
    optimalDpi: 300,
    duplexShiftToleranceMm: 2,
    notes: "Tight 3 mm top, 3.4 mm sides, and 5 mm bottom unprintable border.",
  },
  {
    id: "epson-ecotank",
    name: "Epson EcoTank (L3250 / L4260)",
    shortName: "Epson EcoTank",
    category: "home",
    examples: "Epson EcoTank L3210, L3250, L6270",
    hardwareMarginMm: { top: 3, right: 3, bottom: 3, left: 3 },
    recommendedSafeMarginMm: 10,
    requiresBleedMm: 0,
    minRecommendedDpi: 200,
    optimalDpi: 300,
    duplexShiftToleranceMm: 1.5,
    notes: "Uniform 3 mm hardware edge on standard A4 plain paper.",
  },
  {
    id: "hp-laser",
    name: "HP LaserJet / Brother Laser",
    shortName: "Office Laser (4.2 mm)",
    category: "office",
    examples: "HP LaserJet Pro, Brother HL-L2350, Canon imageCLASS",
    hardwareMarginMm: { top: 4.2, right: 4.2, bottom: 4.2, left: 4.2 },
    recommendedSafeMarginMm: 12,
    requiresBleedMm: 0,
    minRecommendedDpi: 200,
    optimalDpi: 300,
    duplexShiftToleranceMm: 1.5,
    notes: "Uniform 4.2 mm non-printable margin all around. Crisp text down to 6.5 pt.",
  },
  {
    id: "college-copier",
    name: "Copy Center Digital Press (Xerox / Konica)",
    shortName: "Copy Center Press",
    category: "shop",
    examples: "Xerox Versant, Konica Minolta bizhub, Ricoh Pro",
    hardwareMarginMm: { top: 3.5, right: 3.5, bottom: 3.5, left: 3.5 },
    recommendedSafeMarginMm: 12,
    requiresBleedMm: 0,
    minRecommendedDpi: 240,
    optimalDpi: 300,
    duplexShiftToleranceMm: 1.5,
    notes: "High-speed campus digital press. Keep footers 12 mm+ clear of tray drift.",
  },
  {
    id: "commercial-offset",
    name: "Commercial Press (Full Bleed + 3 mm Trim)",
    shortName: "Commercial Press",
    category: "shop",
    examples: "Heidelberg Offset, HP Indigo, Magazine Press",
    hardwareMarginMm: { top: 5, right: 5, bottom: 5, left: 5 },
    recommendedSafeMarginMm: 10,
    requiresBleedMm: 3,
    minRecommendedDpi: 300,
    optimalDpi: 300,
    duplexShiftToleranceMm: 1,
    notes: "Requires 3 mm outer bleed and 5 mm inner quiet zone for guillotine cutting.",
  },
  {
    id: "photo-minilab",
    name: "Photo Lab Minilab (Frontier / Noritsu / DNP)",
    shortName: "Photo Minilab",
    category: "photolab",
    examples: "Fujifilm Frontier, Noritsu QSS, DNP DS620A",
    hardwareMarginMm: { top: 2.5, right: 2.5, bottom: 2.5, left: 2.5 },
    recommendedSafeMarginMm: 5,
    requiresBleedMm: 2,
    minRecommendedDpi: 240,
    optimalDpi: 300,
    duplexShiftToleranceMm: 0,
    notes: "2% borderless overscan edge. Keep faces and signatures 5 mm+ inside.",
  },
  {
    id: "custom",
    name: "Custom Hardware Margins...",
    shortName: "Custom Margins",
    category: "custom",
    examples: "Enter exact Top, Right, Bottom, and Left mm limits",
    hardwareMarginMm: { top: 5, right: 5, bottom: 5, left: 5 },
    recommendedSafeMarginMm: 12,
    requiresBleedMm: 0,
    minRecommendedDpi: 200,
    optimalDpi: 300,
    duplexShiftToleranceMm: 1.5,
    notes: "Uses your exact custom millimeter edge boundaries below.",
  },
];

export const BINDING_PROFILES: BindingProfileSpec[] = [
  {
    id: "none",
    name: "No Binding (Loose Sheets)",
    shortName: "No Binding",
    gutterMm: 0,
    holeZoneMm: 0,
    recommendedEdge: "left",
    visualType: "none",
    defaultCostInr: 0,
    description: "Unbound sheets with zero punch or spine gutter loss.",
    bestFor: "Resumes, certificates, flyers, single-page forms",
  },
  {
    id: "spiral",
    name: "Spiral / Wire-O Coil Binding",
    shortName: "Spiral Binding",
    gutterMm: 15,
    holeZoneMm: 10.5,
    recommendedEdge: "left",
    visualType: "spiral",
    defaultCostInr: 40,
    description: "Punches holes along the binding edge. Needs 15 to 18 mm clearance so letters are never punched.",
    bestFor: "College project reports, lab records, workbooks",
  },
  {
    id: "softbind",
    name: "Soft Binding (Glued Spine)",
    shortName: "Soft Binding",
    gutterMm: 18,
    holeZoneMm: 12,
    recommendedEdge: "left",
    visualType: "softbind",
    defaultCostInr: 60,
    description: "Thermal glue spine curves inward, hiding up to 12 mm near the crease.",
    bestFor: "Project reports, catalogs, handbooks",
  },
  {
    id: "hardbind",
    name: "Hard Binding (Thesis / Dissertation)",
    shortName: "Hard Binding",
    gutterMm: 22,
    holeZoneMm: 15,
    recommendedEdge: "left",
    visualType: "hardbind",
    defaultCostInr: 180,
    description: "Deep sewn or clamped board cover requiring 20 to 26 mm inner spine allowance.",
    bestFor: "University dissertations, final-year thesis submissions",
  },
  {
    id: "staple",
    name: "Corner / Side Staple",
    shortName: "Staple",
    gutterMm: 12,
    holeZoneMm: 10,
    recommendedEdge: "corner",
    visualType: "staple",
    defaultCostInr: 5,
    description: "Reserves a clean 12 mm corner or side staple zone.",
    bestFor: "Assignments, lecture notes, handouts",
  },
  {
    id: "comb",
    name: "Plastic Comb Binding",
    shortName: "Comb Binding",
    gutterMm: 16,
    holeZoneMm: 10,
    recommendedEdge: "left",
    visualType: "comb",
    defaultCostInr: 35,
    description: "Rectangular spine punches require 16 mm inner clearance.",
    bestFor: "School projects, manuals",
  },
  {
    id: "ring-binder",
    name: "2-Hole / 3-Hole Ring Binder",
    shortName: "Ring Binder",
    gutterMm: 18,
    holeZoneMm: 12,
    recommendedEdge: "left",
    visualType: "ring",
    defaultCostInr: 0,
    description: "Circular punch centers sit 12 mm from edge.",
    bestFor: "Course notes, office binders",
  },
  {
    id: "saddle-stitch",
    name: "Saddle-Stitch Booklet Fold",
    shortName: "Booklet Fold",
    gutterMm: 12,
    holeZoneMm: 6,
    recommendedEdge: "left",
    visualType: "saddle",
    defaultCostInr: 20,
    description: "Center-folded booklet accounting for inner fold creep.",
    bestFor: "A5 booklets, event programs, zines",
  },
];

export const USE_CASE_PRESETS: UseCasePreset[] = [
  {
    id: "college-report",
    label: "College Report",
    subtitle: "A4 · Color · Spiral 15 mm",
    patch: {
      mode: "document",
      paperSizeId: "a4",
      orientation: "portrait",
      scaleMode: "actual",
      colorMode: "color",
      grayscalePreview: false,
      duplexMode: "single",
      duplex: false,
      bindingId: "spiral",
      bindingSide: "left",
      bindingMarginMm: 15,
      bindingCostPerCopy: 40,
    },
  },
  {
    id: "lab-record",
    label: "Lab Record",
    subtitle: "A4 · B&W · Spiral 18 mm",
    patch: {
      mode: "document",
      paperSizeId: "a4",
      orientation: "portrait",
      scaleMode: "actual",
      colorMode: "bw",
      grayscalePreview: true,
      duplexMode: "single",
      duplex: false,
      bindingId: "spiral",
      bindingSide: "left",
      bindingMarginMm: 18,
      bindingCostPerCopy: 40,
    },
  },
  {
    id: "thesis",
    label: "University Thesis",
    subtitle: "A4 · Duplex · Hardbind 22 mm",
    patch: {
      mode: "document",
      paperSizeId: "a4",
      orientation: "portrait",
      scaleMode: "actual",
      colorMode: "bw",
      grayscalePreview: true,
      duplexMode: "duplex-long",
      duplex: true,
      bindingId: "hardbind",
      bindingSide: "left",
      bindingMarginMm: 22,
      bindingCostPerCopy: 180,
    },
  },
  {
    id: "notes-eco",
    label: "Notes (Save Paper)",
    subtitle: "A4 · Fit · B&W · Duplex",
    patch: {
      mode: "document",
      paperSizeId: "a4",
      orientation: "portrait",
      scaleMode: "fit",
      colorMode: "bw",
      grayscalePreview: true,
      duplexMode: "duplex-long",
      duplex: true,
      bindingId: "staple",
      bindingSide: "left",
      bindingMarginMm: 12,
      bindingCostPerCopy: 5,
    },
  },
  {
    id: "poster-a3",
    label: "A3 Poster",
    subtitle: "A3 · Fill · Color · Unbound",
    patch: {
      mode: "document",
      paperSizeId: "a3",
      orientation: "portrait",
      scaleMode: "fill",
      colorMode: "color",
      grayscalePreview: false,
      duplexMode: "single",
      duplex: false,
      bindingId: "none",
      bindingMarginMm: 0,
      bindingCostPerCopy: 0,
    },
  },
  {
    id: "resume",
    label: "Resume / CV",
    subtitle: "A4 · 100% · Unbound",
    patch: {
      mode: "document",
      paperSizeId: "a4",
      orientation: "portrait",
      scaleMode: "actual",
      colorMode: "color",
      grayscalePreview: false,
      duplexMode: "single",
      duplex: false,
      bindingId: "none",
      bindingMarginMm: 0,
      bindingCostPerCopy: 0,
    },
  },
  {
    id: "booklet-a5",
    label: "A5 Booklet",
    subtitle: "A5 · Fit · Duplex · Fold",
    patch: {
      mode: "document",
      paperSizeId: "a5",
      orientation: "portrait",
      scaleMode: "fit",
      colorMode: "bw",
      grayscalePreview: true,
      duplexMode: "duplex-long",
      duplex: true,
      bindingId: "saddle-stitch",
      bindingSide: "left",
      bindingMarginMm: 12,
      bindingCostPerCopy: 20,
    },
  },
  {
    id: "photolab-4x6",
    label: "Photo Lab 4×6",
    subtitle: "300 DPI · Minilab · 2% Safe",
    patch: {
      mode: "photo",
      paperSizeId: "photo-4x6",
      printerProfileId: "photo-minilab",
      colorMode: "color",
      grayscalePreview: false,
      bindingId: "none",
      bindingMarginMm: 0,
      bindingCostPerCopy: 0,
    },
  },
];

// Default is UNBOUND ("none") per user request — never forces spiral binding by default!
export const DEFAULT_PRINT_SETTINGS: PrintSettings = {
  mode: "document",
  paperSizeId: "a4",
  orientation: "portrait",
  printerProfileId: "universal-safe",
  customMarginsMm: { top: 5, right: 5, bottom: 5, left: 5 },
  scaleMode: "actual",
  colorMode: "color",
  duplexMode: "single",
  bindingId: "none",
  bindingSide: "left",
  bindingMarginMm: 15,
  spiralHoleDistMm: 8,
  spiralHoleSizeMm: 5,
  includeBleedMarks: false,
  photoFitMode: "fill-crop",
  pageRange: "",
  copies: 1,
  currency: "INR",
  bwCostPerPage: 2,
  colorCostPerPage: 10,
  bindingCostPerCopy: 0,
  overlays: {
    showRedZone: true,
    showBindingStrip: true,
    showSafeArea: true,
    showHolesStaples: true,
    showGutterShadow: true,
    showRulerGuides: false,
    removeBlankPages: true,
  },
  duplex: false,
  grayscalePreview: false,
};

export function getPaperSpec(id: string): PaperSizeSpec {
  return PAPER_SIZES.find((p) => p.id === id) ?? PAPER_SIZES[0];
}

export function getPrinterSpec(id: string): PrinterProfileSpec {
  return PRINTER_PROFILES.find((p) => p.id === id) ?? PRINTER_PROFILES[0];
}

export function getBindingSpec(id: string): BindingProfileSpec {
  return BINDING_PROFILES.find((b) => b.id === id) ?? BINDING_PROFILES[0];
}

export function getOrientedDimensionsMm(
  paper: PaperSizeSpec,
  orientation: "portrait" | "landscape"
): { widthMm: number; heightMm: number } {
  if (orientation === "landscape") {
    return {
      widthMm: Math.max(paper.widthMm, paper.heightMm),
      heightMm: Math.min(paper.widthMm, paper.heightMm),
    };
  }
  return {
    widthMm: Math.min(paper.widthMm, paper.heightMm),
    heightMm: Math.max(paper.widthMm, paper.heightMm),
  };
}

export function parsePageRange(rangeText: string, totalPages: number): number[] {
  const clean = rangeText.trim();
  if (!clean) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const set = new Set<number>();
  for (const part of clean.split(",")) {
    const seg = part.trim();
    if (!seg) continue;
    if (seg.includes("-")) {
      const [aRaw, bRaw] = seg.split("-").map((s) => Number(s.trim()));
      if (!Number.isNaN(aRaw) && !Number.isNaN(bRaw)) {
        const start = Math.max(1, Math.min(aRaw, bRaw));
        const end = Math.min(totalPages, Math.max(aRaw, bRaw));
        for (let p = start; p <= end; p++) set.add(p);
      }
    } else {
      const n = Number(seg);
      if (!Number.isNaN(n) && n >= 1 && n <= totalPages) set.add(n);
    }
  }
  const sorted = Array.from(set).sort((a, b) => a - b);
  return sorted.length > 0 ? sorted : Array.from({ length: totalPages }, (_, i) => i + 1);
}

export function computePrintEconomics(
  totalPages: number,
  blankPagesCount: number,
  settings: PrintSettings
) {
  const selectedPages = parsePageRange(settings.pageRange, totalPages);
  const effectivePages = settings.overlays.removeBlankPages
    ? Math.max(1, selectedPages.length - blankPagesCount)
    : selectedPages.length;
  const isDuplex = settings.duplexMode !== "single";
  const sheetsPerCopy = isDuplex ? Math.ceil(effectivePages / 2) : effectivePages;
  const totalSheets = sheetsPerCopy * Math.max(1, settings.copies);
  const perPageRate =
    settings.colorMode === "bw" ? settings.bwCostPerPage : settings.colorCostPerPage;
  const bindRate = settings.bindingId === "none" ? 0 : settings.bindingCostPerCopy;
  const totalCost =
    (effectivePages * perPageRate + bindRate) * Math.max(1, settings.copies);
  const symbol = settings.currency === "INR" ? "₹" : "$";
  return {
    selectedCount: selectedPages.length,
    effectivePages,
    sheetsPerCopy,
    totalSheets,
    totalCost,
    formattedCost: `${symbol}${totalCost.toFixed(settings.currency === "USD" ? 2 : 0)}`,
    symbol,
  };
}

export function computePageZonesMm(settings: PrintSettings, pageNumber: number) {
  const printer = getPrinterSpec(settings.printerProfileId);
  const binding =
    settings.mode === "photo" ? getBindingSpec("none") : getBindingSpec(settings.bindingId);

  const hardware =
    settings.printerProfileId === "custom"
      ? { ...settings.customMarginsMm }
      : { ...printer.hardwareMarginMm };

  const isDuplex = settings.duplexMode !== "single";
  const isEvenDuplex = isDuplex && pageNumber % 2 === 0;

  let bindingEdge: "left" | "right" | "top" | "corner" | "none" = "none";
  if (binding.visualType !== "none") {
    if (binding.visualType === "staple") {
      bindingEdge = "corner";
    } else if (settings.bindingSide === "top") {
      bindingEdge = "top";
    } else if (settings.bindingSide === "right") {
      bindingEdge = isEvenDuplex ? "left" : "right";
    } else {
      bindingEdge = isEvenDuplex ? "right" : "left";
    }
  }

  const effectiveGutterMm =
    binding.visualType === "none" ? 0 : Math.max(6, settings.bindingMarginMm || binding.gutterMm);

  const effectiveHoleZoneMm =
    binding.visualType === "spiral"
      ? settings.spiralHoleDistMm + settings.spiralHoleSizeMm / 2
      : binding.holeZoneMm;

  const safeMargin = {
    top: Math.max(hardware.top + 2.5, printer.recommendedSafeMarginMm * 0.65),
    bottom: Math.max(hardware.bottom + 2, printer.recommendedSafeMarginMm * 0.75),
    left: Math.max(hardware.left + 2.5, printer.recommendedSafeMarginMm * 0.65),
    right: Math.max(hardware.right + 2.5, printer.recommendedSafeMarginMm * 0.65),
  };

  if (bindingEdge === "left") safeMargin.left = Math.max(safeMargin.left, effectiveGutterMm);
  if (bindingEdge === "right") safeMargin.right = Math.max(safeMargin.right, effectiveGutterMm);
  if (bindingEdge === "top") safeMargin.top = Math.max(safeMargin.top, effectiveGutterMm);

  return {
    hardware,
    safeMargin,
    bindingEdge,
    bindingGutterMm: effectiveGutterMm,
    bindingHoleZoneMm: effectiveHoleZoneMm,
    bindingType: binding.visualType,
    bleedMm: settings.includeBleedMarks
      ? Math.max(3, printer.requiresBleedMm)
      : printer.requiresBleedMm,
  };
}

export function buildPrintShopInstructions(
  fileName: string,
  totalPages: number,
  blankPages: number,
  settings: PrintSettings
): string {
  const paper = getPaperSpec(settings.paperSizeId);
  const dims = getOrientedDimensionsMm(paper, settings.orientation);
  const binding = getBindingSpec(settings.bindingId);
  const econ = computePrintEconomics(totalPages, blankPages, settings);

  const scaleLabel =
    settings.scaleMode === "actual"
      ? "Actual size 100% (do NOT shrink or fit)"
      : settings.scaleMode === "fit"
        ? "Fit to printable area"
        : "Fill / Borderless crop";

  const sidesLabel =
    settings.duplexMode === "single"
      ? "Single-sided"
      : settings.duplexMode === "duplex-long"
        ? "Double-sided (flip on long edge)"
        : "Double-sided (flip on short edge)";

  return [
    `PRINT SHOP INSTRUCTIONS (${fileName})`,
    `Paper: ${paper.shortName} (${dims.widthMm} × ${dims.heightMm} mm), ${settings.orientation}`,
    `Scale: ${scaleLabel}`,
    `Color & Sides: ${settings.colorMode === "bw" ? "Black & White" : "Full Color"} · ${sidesLabel}`,
    `Binding: ${
      binding.visualType === "none"
        ? "No binding (loose sheets)"
        : `${binding.shortName} on ${settings.bindingSide} edge (${settings.bindingMarginMm} mm safe clearance)`
    }`,
    `Pages & Copies: ${settings.pageRange.trim() || `All (${totalPages} pages)`} × ${settings.copies} copy (${econ.totalSheets} physical sheets)`,
    `Estimated Total: ${econ.formattedCost}`,
  ].join("\n");
}

export function mmToCm(mm: number): string {
  return (mm / 10).toFixed(1);
}

export function mmToInches(mm: number): string {
  return (mm / 25.4).toFixed(2);
}

export function ptToMm(pt: number): number {
  return (pt * 25.4) / 72;
}

export function mmToPt(mm: number): number {
  return (mm * 72) / 25.4;
}

export function twipsToMm(twips: number): number {
  return (twips / 1440) * 25.4;
}
