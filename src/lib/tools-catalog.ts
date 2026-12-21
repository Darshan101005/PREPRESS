export type ToolCategory =
  | "Color & Ink"
  | "PDF & Bleed"
  | "Packaging & Labels"
  | "Books & Binding"
  | "Image & DPI";

export type ToolSlug =
  | "rgb-to-cmyk"
  | "ink-coverage"
  | "dpi-checker"
  | "bleed-crop-marks"
  | "packaging-dieline"
  | "spine-calculator"
  | "booklet-imposition"
  | "grayscale-k-black";

export interface PrepressToolMeta {
  slug: ToolSlug;
  title: string;
  shortTitle: string;
  category: ToolCategory;
  badge: string;
  description: string;
  inputs: string;
  output: string;
  highlights: string[];
}

export const TOOL_CATEGORIES: ("All" | ToolCategory)[] = [
  "All",
  "Color & Ink",
  "PDF & Bleed",
  "Packaging & Labels",
  "Books & Binding",
  "Image & DPI",
];

export const PREPRESS_TOOLS: PrepressToolMeta[] = [
  {
    slug: "rgb-to-cmyk",
    title: "RGB to CMYK Converter & Soft-Proofer",
    shortTitle: "RGB to CMYK",
    category: "Color & Ink",
    badge: "FOGRA39 · SWOP v2 · GRACoL",
    description:
      "Preview out-of-gamut neon shifts before printing, preserve crisp 100% K pure black text, and export a genuine DeviceCMYK press PDF locally.",
    inputs: "PDF, JPG, PNG, WebP",
    output: "DeviceCMYK PDF",
    highlights: [
      "6 regional press profiles (FOGRA39, FOGRA51, SWOP v2, GRACoL, Uncoated, Newsprint)",
      "Live CMYK soft-proof and out-of-gamut warning overlay",
      "Smart pure-K black text preservation (zero 4-plate registration blur)",
    ],
  },
  {
    slug: "ink-coverage",
    title: "CMYK Ink Coverage & TAC Heatmap",
    shortTitle: "Ink & TAC Map",
    category: "Color & Ink",
    badge: "240%–320% TAC Check",
    description:
      "Inspect per-plate Cyan, Magenta, Yellow, and Black coverage, preview individual C/M/Y/K separations, and catch heavy ink areas that cause smudging or paper curl.",
    inputs: "PDF, JPG, PNG, WebP",
    output: "Live Plate & TAC Analysis",
    highlights: [
      "Individual C, M, Y, and K ink separation viewer",
      "False-color TAC heatmap against coated, uncoated, or newsprint ceilings",
      "Detects 4-plate rich black buildup and excessive ink area",
    ],
  },
  {
    slug: "dpi-checker",
    title: "PDF & Image Effective DPI Checker",
    shortTitle: "DPI / PPI Check",
    category: "Image & DPI",
    badge: "300 PPI Print Matrix",
    description:
      "Extract true placed effective PPI for every embedded image inside a PDF using its placement matrix, or test any photo across commercial print and poster sizes.",
    inputs: "PDF, JPG, PNG, WebP",
    output: "Per-Image Effective PPI Report",
    highlights: [
      "True placed PPI calculation inside PDFs (flags stretched or soft images)",
      "Commercial print (300 PPI), uncoated (240 PPI), and wide-format (150 PPI) thresholds",
      "Instant safe print-size recommendation table for photos",
    ],
  },
  {
    slug: "bleed-crop-marks",
    title: "Bleed & Crop Marks Generator",
    shortTitle: "Bleed & Marks",
    category: "PDF & Bleed",
    badge: "TrimBox · BleedBox",
    description:
      "Add seamless Mirror-Bleed, Edge-Stretch, or Vector-Scale bleed aprons (2 mm to 10 mm) with real PDF TrimBox/BleedBox metadata and 4-plate registration crop marks.",
    inputs: "PDF",
    output: "Press-Ready PDF with TrimBox & Marks",
    highlights: [
      "Mirror-bleed reflects perimeter pixels outward while keeping vector text sharp",
      "Writes real PDF TrimBox, BleedBox, and MediaBox dictionaries",
      "0.35 pt CMYK registration crop marks and optional target marks outside bleed",
    ],
  },
  {
    slug: "packaging-dieline",
    title: "Packaging, Dieline & GS1 Barcode Preflight",
    shortTitle: "Packaging & Barcode",
    category: "Packaging & Labels",
    badge: "CutContour · EAN-13",
    description:
      "Inspect PDF packaging files for CutContour, Crease, Spot UV, Foil, and White Ink spot plates, duplicate Pantones, and overprint traps, plus generate 100% K vector EAN-13 barcodes.",
    inputs: "PDF + EAN-13 Digits",
    output: "Dieline Audit + 100% K Barcode PDF",
    highlights: [
      "Separates Pantone brand inks from technical CutContour / Crease / White plates",
      "Flags duplicate Pantone swatches and white overprint knockout risks",
      "Built-in GS1 EAN-13 generator exporting pure C0 M0 Y0 K100 vector PDF",
    ],
  },
  {
    slug: "spine-calculator",
    title: "Book Spine & Full-Cover Template Generator",
    shortTitle: "Spine & Cover",
    category: "Books & Binding",
    badge: "Paperback · Hardcover · KDP",
    description:
      "Compute exact paperback and hardcover casewrap spine and full-cover dimensions by paper caliper or Amazon KDP specs, and download a 1:1 vector cover template PDF.",
    inputs: "Page Count & Paper Stock",
    output: "1:1 Vector Cover Guide PDF",
    highlights: [
      "Supports Perfect Bound paperbacks and Hardcover casewrap boards/hinges/wrap",
      "Includes 70–170 gsm caliper presets plus exact Amazon KDP White & Cream specs",
      "Downloads a 1:1 CMYK vector cover PDF with TrimBox, BleedBox, spine & ISBN zone",
    ],
  },
  {
    slug: "booklet-imposition",
    title: "Booklet Saddle-Stitch Imposer",
    shortTitle: "Booklet Impose",
    category: "Books & Binding",
    badge: "4-Page Signatures + Creep",
    description:
      "Automatically pad any PDF to a multiple of 4, reorder pages into ready-to-fold saddle-stitch 2-up signatures, and apply paper-thickness creep compensation in pure vector.",
    inputs: "PDF",
    output: "Imposed 2-Up Vector Booklet PDF",
    highlights: [
      "Exact 4-page signature sheet reordering (Front & Back duplex map)",
      "Paper-caliper shingling/creep compensation keeps fore-edge margins uniform",
      "100% vector output onto A4, A3, or US Letter sheets with center fold ticks",
    ],
  },
  {
    slug: "grayscale-k-black",
    title: "Pure K-Black / Grayscale PDF Converter",
    shortTitle: "Pure K-Black",
    category: "Color & Ink",
    badge: "1-Channel DeviceGray",
    description:
      "Strip all Cyan, Magenta, and Yellow channels into a genuine 1-channel DeviceGray PDF so print shops never charge color rates and body text stays razor-sharp.",
    inputs: "PDF, JPG, PNG, WebP",
    output: "DeviceGray 1-Channel PDF",
    highlights: [
      "True 1-channel DeviceGray output with zero C, M, or Y ink",
      "Optional dark-text pure black snapping for ultra-crisp office and thesis prints",
      "Prevents accidental 4-color black click surcharges at commercial counters",
    ],
  },
];

export function getToolBySlug(slug: string): PrepressToolMeta | undefined {
  return PREPRESS_TOOLS.find((t) => t.slug === slug);
}
