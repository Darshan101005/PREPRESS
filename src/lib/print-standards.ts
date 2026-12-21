export type PrintMode = "document" | "photo";
export type PaperCategory = "document" | "photo";
export type ScaleMode = "actual" | "fit" | "fill";
export type DuplexMode = "single" | "duplex-long" | "duplex-short";
export type BindingSide = "left" | "top" | "right";
export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP";
export type MeasurementUnit = "mm" | "cm" | "in";
export type PassportSheetId = "4x6" | "5x7" | "a4";
export type ImpositionMode = "1-up" | "2-up" | "4-up";
export type ColorSimulation = "srgb" | "eco-draft" | "warm-matte" | "laser-bw" | "photocopy";
export type PhotoFinish = "glossy" | "luster" | "matte";
export type PhotoFilter = "natural" | "warm" | "bw-studio";

export interface PaperStockSpec {
  id: string;
  gsm: number;
  label: string;
  mmPerSheet: number;
  category: "document" | "photo";
}

export const PAPER_STOCKS: PaperStockSpec[] = [
  { id: "70gsm", gsm: 70, label: "70 gsm Economy Copy", mmPerSheet: 0.09, category: "document" },
  { id: "80gsm", gsm: 80, label: "80 gsm Standard Office", mmPerSheet: 0.105, category: "document" },
  { id: "100gsm", gsm: 100, label: "100 gsm Thesis / Laser", mmPerSheet: 0.128, category: "document" },
  { id: "130gsm", gsm: 130, label: "130 gsm Gloss Brochure", mmPerSheet: 0.145, category: "document" },
  { id: "170gsm", gsm: 170, label: "170 gsm Heavy Silk", mmPerSheet: 0.19, category: "document" },
  { id: "240gsm", gsm: 240, label: "240 gsm Lustre RC Photo", mmPerSheet: 0.25, category: "photo" },
  { id: "260gsm", gsm: 260, label: "260 gsm Glossy Photo Lab", mmPerSheet: 0.28, category: "photo" },
  { id: "300gsm", gsm: 300, label: "300 gsm Fine Art Matte", mmPerSheet: 0.34, category: "photo" },
];

export interface BulkSlab {
  id: string;
  minPages: number;
  maxPages: number | null;
  bwRate: number;
  colorRate: number;
}

export interface PrintCostConfig {
  currency: CurrencyCode;
  colorMixMode: "all-bw" | "all-color" | "mixed";
  mixedColorPages: number;
  bwSingleRate: number;
  bwDuplexSheetRate: number;
  colorSingleRate: number;
  colorDuplexSheetRate: number;
  useBulkSlabs: boolean;
  slabMode: "tiered" | "flat";
  slabs: BulkSlab[];
  bindingFeePerCopy: number;
  coverSheetFeePerCopy: number;
}

export const DEFAULT_COST_CONFIG: PrintCostConfig = {
  currency: "INR",
  colorMixMode: "all-color",
  mixedColorPages: 0,
  bwSingleRate: 0,
  bwDuplexSheetRate: 0,
  colorSingleRate: 0,
  colorDuplexSheetRate: 0,
  useBulkSlabs: false,
  slabMode: "tiered",
  slabs: [
    { id: "slab-1", minPages: 1, maxPages: 20, bwRate: 2, colorRate: 10 },
    { id: "slab-2", minPages: 21, maxPages: null, bwRate: 1.5, colorRate: 8 },
  ],
  bindingFeePerCopy: 0,
  coverSheetFeePerCopy: 0,
};

export const BOOK_COVER_COLORS = [
  { id: "emerald", label: "Forest Green", hex: "#15803d", border: "#166534" },
  { id: "orange", label: "Signal Orange", hex: "#ea580c", border: "#c2410c" },
  { id: "navy", label: "Academic Navy", hex: "#1e3a5f", border: "#152a45" },
  { id: "linen", label: "Warm Linen", hex: "#d6cfc2", border: "#b8afa0" },
  { id: "slate", label: "Cool Slate", hex: "#475569", border: "#334155" },
] as const;

export const COLOR_SIMULATIONS: { id: ColorSimulation; label: string; cssFilter: string }[] = [
  { id: "srgb", label: "Standard Color (sRGB)", cssFilter: "none" },
  { id: "eco-draft", label: "Draft / Eco Ink Saver", cssFilter: "contrast(0.88) brightness(1.07) saturate(0.72)" },
  { id: "warm-matte", label: "Warm Matte Paper", cssFilter: "sepia(0.14) contrast(0.95) brightness(0.99)" },
  { id: "laser-bw", label: "High-Contrast Laser B&W", cssFilter: "grayscale(100%) contrast(1.22)" },
  { id: "photocopy", label: "Photocopy-Safe Grayscale", cssFilter: "grayscale(100%) contrast(1.08) brightness(1.03)" },
];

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
  measurementUnit: MeasurementUnit;
  bwCostPerPage: number;
  colorCostPerPage: number;
  bindingCostPerCopy: number;
  costConfig: PrintCostConfig;
  paperStockId: string;
  bookCoverColorId: string;
  imposition: ImpositionMode;
  colorSimulation: ColorSimulation;
  nudgeXMm: number;
  nudgeYMm: number;
  centerInSafeFrame: boolean;
  mirrorDuplexX: boolean;
  stampPageNumbers: boolean;
  photoPanX: number;
  photoPanY: number;
  photoBrightness: number;
  photoContrast: number;
  photoFinish: PhotoFinish;
  photoFilter: PhotoFilter;
  photoTargetDpi: number;
  passportSheetId: PassportSheetId;
  overlays: OverlayToggles;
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
    name: "Standard Printer (Safe 5 mm)",
    shortName: "Standard Printer (5 mm)",
    category: "universal",
    isDefault: true,
    examples: "Standard across office lasers, print shops, Canon, Epson & Brother",
    hardwareMarginMm: { top: 5, right: 5, bottom: 5, left: 5 },
    recommendedSafeMarginMm: 10,
    requiresBleedMm: 0,
    minRecommendedDpi: 200,
    optimalDpi: 300,
    duplexShiftToleranceMm: 2,
    notes: "Uniform 5 mm safe border on all 4 sides — works across office lasers, copy shops, Canon, Epson, and Brother.",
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
    hardwareMarginMm: { top: 3, right: 3, bottom: 3, left: 3 },
    recommendedSafeMarginMm: 8,
    requiresBleedMm: 3,
    minRecommendedDpi: 300,
    optimalDpi: 300,
    duplexShiftToleranceMm: 1,
    notes: "Requires 3 mm outer bleed and 3 mm inner trim safety for guillotine cutting (300% coated TAC).",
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
    id: "spiral-report",
    label: "Spiral Report",
    subtitle: "A4 · Color · Spiral 15 mm",
    patch: {
      mode: "document",
      paperSizeId: "a4",
      orientation: "portrait",
      scaleMode: "actual",
      colorMode: "color",
      colorSimulation: "srgb",
      grayscalePreview: false,
      duplexMode: "single",
      duplex: false,
      bindingId: "spiral",
      bindingSide: "left",
      bindingMarginMm: 15,
      paperStockId: "80gsm",
    },
  },
  {
    id: "thesis",
    label: "Bound Thesis",
    subtitle: "A4 · Duplex · Hardbind 22 mm · 100 gsm",
    patch: {
      mode: "document",
      paperSizeId: "a4",
      paperStockId: "100gsm",
      orientation: "portrait",
      scaleMode: "actual",
      colorMode: "bw",
      colorSimulation: "srgb",
      grayscalePreview: true,
      duplexMode: "duplex-long",
      duplex: true,
      bindingId: "hardbind",
      bindingSide: "left",
      bindingMarginMm: 22,
    },
  },
  {
    id: "notes-eco",
    label: "Eco Notes (2-Side)",
    subtitle: "A4 · B&W · Double-Sided · Staple",
    patch: {
      mode: "document",
      paperSizeId: "a4",
      paperStockId: "80gsm",
      orientation: "portrait",
      scaleMode: "fit",
      colorMode: "bw",
      colorSimulation: "srgb",
      grayscalePreview: true,
      duplexMode: "duplex-long",
      duplex: true,
      bindingId: "staple",
      bindingSide: "left",
      bindingMarginMm: 12,
    },
  },
  {
    id: "poster-a3",
    label: "A3 Poster",
    subtitle: "A3 · Copy Center · Full Color · Unbound",
    patch: {
      mode: "document",
      paperSizeId: "a3",
      printerProfileId: "college-copier",
      paperStockId: "130gsm",
      orientation: "portrait",
      scaleMode: "fill",
      colorMode: "color",
      colorSimulation: "srgb",
      grayscalePreview: false,
      duplexMode: "single",
      duplex: false,
      bindingId: "none",
      bindingMarginMm: 0,
    },
  },
  {
    id: "photolab-4x6",
    label: "Photo Lab 4×6",
    subtitle: "4×6 in · Minilab · 300 DPI · Borderless",
    patch: {
      mode: "photo",
      paperSizeId: "photo-4x6",
      printerProfileId: "photo-minilab",
      paperStockId: "260gsm",
      photoTargetDpi: 300,
      colorMode: "color",
      grayscalePreview: false,
      bindingId: "none",
      bindingMarginMm: 0,
      photoFitMode: "fill-crop",
    },
  },
  {
    id: "photolab-5x7",
    label: "5×7 Portrait",
    subtitle: "5×7 in · 300 DPI · Framed Portrait",
    patch: {
      mode: "photo",
      paperSizeId: "photo-5x7",
      printerProfileId: "photo-minilab",
      paperStockId: "260gsm",
      photoTargetDpi: 300,
      colorMode: "color",
      grayscalePreview: false,
      bindingId: "none",
      photoFitMode: "fill-crop",
    },
  },
  {
    id: "photolab-8x10",
    label: "8×10 Gallery",
    subtitle: "8×10 in · White Border · 600 DPI",
    patch: {
      mode: "photo",
      paperSizeId: "photo-8x10",
      printerProfileId: "photo-minilab",
      paperStockId: "300gsm",
      photoTargetDpi: 600,
      colorMode: "color",
      grayscalePreview: false,
      bindingId: "none",
      photoFitMode: "fit-border",
    },
  },
  {
    id: "photolab-passport",
    label: "Passport Sheet",
    subtitle: "35×45 mm · 4×6 / 5×7 / A4 Sheet",
    patch: {
      mode: "photo",
      paperSizeId: "photo-passport-intl",
      passportSheetId: "4x6",
      orientation: "portrait",
      printerProfileId: "photo-minilab",
      paperStockId: "260gsm",
      photoTargetDpi: 300,
      colorMode: "color",
      grayscalePreview: false,
      bindingId: "none",
      photoFitMode: "fill-crop",
    },
  },
];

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
  measurementUnit: "mm",
  bwCostPerPage: 0,
  colorCostPerPage: 0,
  bindingCostPerCopy: 0,
  costConfig: DEFAULT_COST_CONFIG,
  paperStockId: "80gsm",
  bookCoverColorId: "emerald",
  imposition: "1-up",
  colorSimulation: "srgb",
  nudgeXMm: 0,
  nudgeYMm: 0,
  centerInSafeFrame: true,
  mirrorDuplexX: true,
  stampPageNumbers: false,
  photoPanX: 50,
  photoPanY: 50,
  photoBrightness: 100,
  photoContrast: 100,
  photoFinish: "luster",
  photoFilter: "natural",
  photoTargetDpi: 300,
  passportSheetId: "4x6",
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
  blankPages: number[] | number,
  settings: PrintSettings,
  deletedPages: number[] = []
) {
  const selectedPages = parsePageRange(settings.pageRange, totalPages);
  const deletedSet = new Set(deletedPages);
  const blankSet = new Set(
    Array.isArray(blankPages)
      ? settings.overlays.removeBlankPages
        ? blankPages
        : []
      : []
  );
  const effectivePages = Array.isArray(blankPages)
    ? Math.max(
        0,
        selectedPages.filter((p) => !deletedSet.has(p) && !blankSet.has(p)).length
      )
    : Math.max(
        0,
        selectedPages.length -
          deletedSet.size -
          (settings.overlays.removeBlankPages ? blankPages : 0)
      );
  const isDuplex = settings.duplexMode !== "single";
  const pagesPerSide = settings.imposition === "4-up" ? 4 : settings.imposition === "2-up" ? 2 : 1;
  const logicalSides = Math.ceil(effectivePages / pagesPerSide);
  const sheetsPerCopy = isDuplex ? Math.ceil(logicalSides / 2) : logicalSides;
  const totalSheets = sheetsPerCopy * Math.max(1, settings.copies);
  const perPageRate =
    settings.colorMode === "bw" ? settings.bwCostPerPage : settings.colorCostPerPage;
  const bindRate = settings.bindingId === "none" ? 0 : settings.bindingCostPerCopy;
  const totalCost =
    (logicalSides * perPageRate + bindRate) * Math.max(1, settings.copies);
  const symbolMap: Record<CurrencyCode, string> = {
    INR: "₹",
    USD: "$",
    EUR: "€",
    GBP: "£",
  };
  const symbol = symbolMap[settings.currency] ?? "$";
  const stock = PAPER_STOCKS.find((s) => s.id === settings.paperStockId) ?? PAPER_STOCKS[1];
  const spineMm = Number((sheetsPerCopy * stock.mmPerSheet).toFixed(1));
  return {
    selectedCount: selectedPages.length,
    effectivePages,
    sheetsPerCopy,
    totalSheets,
    totalCost,
    spineMm,
    stockGsm: stock.gsm,
    formattedCost: `${symbol}${totalCost.toFixed(settings.currency === "INR" ? 0 : 2)}`,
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

export function computeCustomPrintCost(
  totalPages: number,
  blankPages: number[],
  settings: PrintSettings,
  deletedPages: number[] = []
) {
  const cfg = settings.costConfig;
  const selectedPages = parsePageRange(settings.pageRange, totalPages);
  const blankSet = new Set(blankPages);
  const deletedSet = new Set(deletedPages);
  const effectivePageList = selectedPages.filter(
    (p) => !deletedSet.has(p) && (!settings.overlays.removeBlankPages || !blankSet.has(p))
  );
  const effectivePages = Math.max(0, effectivePageList.length);
  const copies = Math.max(1, settings.copies);
  const isDuplex = settings.duplexMode !== "single";

  const colorPages =
    cfg.colorMixMode === "all-color"
      ? effectivePages
      : cfg.colorMixMode === "all-bw"
        ? 0
        : Math.max(0, Math.min(effectivePages, cfg.mixedColorPages));
  const bwPages = Math.max(0, effectivePages - colorPages);

  const calcSlabCost = (count: number, kind: "bw" | "color") => {
    if (count <= 0) return 0;
    const sorted = [...cfg.slabs].sort((a, b) => a.minPages - b.minPages);
    if (sorted.length === 0) return 0;

    if (cfg.slabMode === "flat") {
      const matched =
        sorted.find(
          (s) => count >= s.minPages && (s.maxPages === null || count <= s.maxPages)
        ) ?? sorted[sorted.length - 1];
      return count * (kind === "bw" ? matched.bwRate : matched.colorRate);
    }

    let remaining = count;
    let sum = 0;
    for (const slab of sorted) {
      if (remaining <= 0) break;
      const cap =
        slab.maxPages === null ? remaining : Math.max(0, slab.maxPages - slab.minPages + 1);
      const take = Math.min(remaining, cap);
      sum += take * (kind === "bw" ? slab.bwRate : slab.colorRate);
      remaining -= take;
    }
    return sum;
  };

  let bwPrintPerCopy = 0;
  let colorPrintPerCopy = 0;

  if (cfg.useBulkSlabs) {
    bwPrintPerCopy = calcSlabCost(bwPages * copies, "bw") / copies;
    colorPrintPerCopy = calcSlabCost(colorPages * copies, "color") / copies;
    if (isDuplex) {
      const bwDuplexFactor =
        cfg.bwSingleRate > 0 && cfg.bwDuplexSheetRate > 0
          ? cfg.bwDuplexSheetRate / (cfg.bwSingleRate * 2)
          : 1;
      const colorDuplexFactor =
        cfg.colorSingleRate > 0 && cfg.colorDuplexSheetRate > 0
          ? cfg.colorDuplexSheetRate / (cfg.colorSingleRate * 2)
          : 1;
      bwPrintPerCopy *= bwDuplexFactor;
      colorPrintPerCopy *= colorDuplexFactor;
    }
  } else if (isDuplex) {
    const bwSheets = Math.ceil(bwPages / 2);
    const colorSheets = Math.ceil(colorPages / 2);
    const bwFullPairs = Math.floor(bwPages / 2);
    const bwRemainder = bwPages % 2;
    const colorFullPairs = Math.floor(colorPages / 2);
    const colorRemainder = colorPages % 2;

    bwPrintPerCopy =
      cfg.bwDuplexSheetRate > 0
        ? bwFullPairs * cfg.bwDuplexSheetRate +
          bwRemainder * (cfg.bwSingleRate > 0 ? cfg.bwSingleRate : cfg.bwDuplexSheetRate)
        : bwSheets * 2 * cfg.bwSingleRate;
    colorPrintPerCopy =
      cfg.colorDuplexSheetRate > 0
        ? colorFullPairs * cfg.colorDuplexSheetRate +
          colorRemainder *
            (cfg.colorSingleRate > 0 ? cfg.colorSingleRate : cfg.colorDuplexSheetRate)
        : colorSheets * 2 * cfg.colorSingleRate;
  } else {
    bwPrintPerCopy = bwPages * cfg.bwSingleRate;
    colorPrintPerCopy = colorPages * cfg.colorSingleRate;
  }

  const bindingPerCopy = settings.bindingId === "none" ? 0 : cfg.bindingFeePerCopy;
  const coverPerCopy = cfg.coverSheetFeePerCopy;
  const perCopyTotal = bwPrintPerCopy + colorPrintPerCopy + bindingPerCopy + coverPerCopy;
  const grandTotal = perCopyTotal * copies;

  const symbolMap: Record<CurrencyCode, string> = {
    INR: "₹",
    USD: "$",
    EUR: "€",
    GBP: "£",
  };
  const symbol = symbolMap[cfg.currency] ?? "₹";
  const fmt = (n: number) =>
    `${symbol}${cfg.currency === "INR" ? Math.round(n * 100) / 100 : n.toFixed(2)}`;

  const hasRates =
    cfg.bwSingleRate > 0 ||
    cfg.bwDuplexSheetRate > 0 ||
    cfg.colorSingleRate > 0 ||
    cfg.colorDuplexSheetRate > 0 ||
    cfg.useBulkSlabs ||
    bindingPerCopy > 0 ||
    coverPerCopy > 0;

  return {
    symbol,
    hasRates,
    effectivePages,
    bwPages,
    colorPages,
    sheetsPerCopy: isDuplex ? Math.ceil(effectivePages / 2) : effectivePages,
    totalSheets: (isDuplex ? Math.ceil(effectivePages / 2) : effectivePages) * copies,
    bwTotal: bwPrintPerCopy * copies,
    colorTotal: colorPrintPerCopy * copies,
    bindingTotal: bindingPerCopy * copies,
    coverTotal: coverPerCopy * copies,
    perCopyTotal,
    grandTotal,
    formattedGrandTotal: fmt(grandTotal),
    formattedPerCopy: fmt(perCopyTotal),
    fmt,
  };
}

export function buildPrintShopInstructions(
  fileName: string,
  totalPages: number,
  blankPages: number[] | number,
  settings: PrintSettings,
  deletedPages: number[] = []
): string {
  const paper = getPaperSpec(settings.paperSizeId);
  const dims = getOrientedDimensionsMm(paper, settings.orientation);
  const binding = getBindingSpec(settings.bindingId);
  const econ = computePrintEconomics(totalPages, blankPages, settings, deletedPages);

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
    `PRINT SHOP INSTRUCTIONS`,
    `File: ${fileName}`,
    `Paper: ${paper.shortName} (${dims.widthMm} × ${dims.heightMm} mm), ${settings.orientation}`,
    `Stock: ${econ.stockGsm} gsm · Est. Spine ${econ.spineMm} mm`,
    `Scale: ${scaleLabel}`,
    `Color & Sides: ${settings.colorMode === "bw" ? "Black & White" : "Full Color"} · ${sidesLabel}`,
    `Binding: ${
      binding.visualType === "none"
        ? "No binding (loose sheets)"
        : `${binding.shortName} on ${settings.bindingSide} edge (${settings.bindingMarginMm} mm safe clearance)`
    }`,
    `Pages & Copies: ${settings.pageRange.trim() || `All (${totalPages} pages)`} × ${settings.copies} copy (${econ.totalSheets} physical sheets)`,
  ].join("\n");
}

export function mmToCm(mm: number): string {
  return (mm / 10).toFixed(1);
}

export function mmToInches(mm: number): string {
  return (mm / 25.4).toFixed(2);
}

export function formatUnit(mm: number, unit: MeasurementUnit, signed = false): string {
  const prefix = signed && mm > 0 ? "+" : "";
  if (unit === "cm") return `${prefix}${(mm / 10).toFixed(2).replace(/\.00$/, "")} cm`;
  if (unit === "in") return `${prefix}${(mm / 25.4).toFixed(2)} in`;
  return `${prefix}${Number(mm.toFixed(1))} mm`;
}

export function formatDimsPair(wMm: number, hMm: number, unit: MeasurementUnit): string {
  if (unit === "cm") return `${(wMm / 10).toFixed(1)} × ${(hMm / 10).toFixed(1)} cm`;
  if (unit === "in") return `${(wMm / 25.4).toFixed(2)} × ${(hMm / 25.4).toFixed(2)} in`;
  return `${Number(wMm.toFixed(1))} × ${Number(hMm.toFixed(1))} mm`;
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
