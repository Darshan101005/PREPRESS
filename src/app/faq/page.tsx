"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Search, X } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { usePrepress } from "@/context/prepress-context";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface FaqItem {
  id: string;
  category:
    | "Privacy & Files"
    | "Margins & Printers"
    | "Binding & Books"
    | "Photo Lab & DPI"
    | "3D & Real Size"
    | "Auto-Fix & Export"
    | "Plans & Coins";
  question: string;
  answer: string;
  tags: string[];
}

const CATEGORIES = [
  "All",
  "Privacy & Files",
  "Margins & Printers",
  "Binding & Books",
  "Photo Lab & DPI",
  "3D & Real Size",
  "Auto-Fix & Export",
  "Plans & Coins",
] as const;

const FAQ_ITEMS: FaqItem[] = [
  {
    id: "privacy-upload",
    category: "Privacy & Files",
    question: "Are my PDFs, Word documents, or photos ever uploaded to a server?",
    answer:
      "Never. Every file you drop into Prepress stays strictly inside your browser memory. Page rendering, millimeter margin checks, blank-page detection, 3D desk previews, and Auto-Fix PDF or photo exports all execute locally on your device with zero server uploads and zero file retention.",
    tags: ["privacy", "upload", "server", "confidential", "local", "security"],
  },
  {
    id: "file-formats",
    category: "Privacy & Files",
    question: "Which file formats does Prepress support?",
    answer:
      "Prepress supports PDF (.pdf), Microsoft Word (.docx), and high-resolution images (JPG, JPEG, PNG, WebP) for Photo Lab proofing. Word files are parsed directly in browser memory alongside their native page size, margin, footer, and gutter XML dimensions.",
    tags: ["pdf", "docx", "word", "jpg", "png", "webp", "formats"],
  },
  {
    id: "camera-privacy",
    category: "Privacy & Files",
    question: "Does the Camera Overlay record or store any video?",
    answer:
      "No. When you choose to launch the optional Camera Overlay inside Studio, the live video stream stays strictly on your device to help align your document frame over a real tabletop or photo frame. Nothing is recorded, captured, or sent anywhere, and the camera releases immediately when you leave the tab.",
    tags: ["camera", "video", "privacy", "permission", "ar"],
  },
  {
    id: "bottom-page-numbers",
    category: "Margins & Printers",
    question: "Why do bottom page numbers disappear on home and campus printers?",
    answer:
      "Many consumer inkjets (such as HP DeskJet, Smart Tank, and older campus printers) hold the bottom 12.7 mm (0.5 in) of the sheet under feed rollers while finishing a print pass. Any page number, footer, or signature sitting inside that strip cannot receive ink and gets silently sliced off.",
    tags: ["footer", "page number", "hp", "inkjet", "12.7", "roller", "cut off", "clipped"],
  },
  {
    id: "unknown-printer",
    category: "Margins & Printers",
    question: "What printer profile should I choose if I don't know the print shop's machine?",
    answer:
      "Keep the default 'Standard Printer (Safe 5 mm)' profile. It enforces a uniform 5 mm non-printable border on all four sides that works across office lasers, copy centers, Canon, Epson, and Brother printers (switch to HP Inkjet if using a DeskJet with a 12.7 mm bottom roller).",
    tags: ["default", "unknown", "printer", "shop", "safe", "margins"],
  },
  {
    id: "letter-vs-a4",
    category: "Margins & Printers",
    question: "Why does a US Letter document print strangely on ISO A4 paper?",
    answer:
      "US Letter (215.9 × 279.4 mm) is wider and shorter than ISO A4 (210 × 297 mm). Printing a Letter PDF at 100% scale on an A4 shop tray clips nearly 6 mm off the side edges, while forcing 'Fit to page' unexpectedly shrinks all fonts and diagrams. Prepress detects size mismatches immediately and re-canvases your document cleanly during Auto-Fix.",
    tags: ["a4", "letter", "size mismatch", "shrink", "scale", "iso", "ansi"],
  },
  {
    id: "custom-margins",
    category: "Margins & Printers",
    question: "Can I enter my own printer's exact non-printable millimeter margins?",
    answer:
      "Yes. Choose 'Custom Hardware Margins...' in the Printer Profile dropdown inside Document Studio to type exact Top, Right, Bottom, and Left millimeter boundaries from your printer's manual.",
    tags: ["custom", "mm", "margins", "printer profile"],
  },
  {
    id: "blank-pages",
    category: "Margins & Printers",
    question: "How does Prepress catch and remove accidental blank pages?",
    answer:
      "Prepress scans pixel ink coverage across every page of your PDF or Word file. Stray empty pages (often created by hidden Word section breaks) are flagged in the bottom page strip and can be removed during Auto-Fix when 'Strip blank pages in Auto-Fix' is enabled, saving print-shop charges and keeping double-sided spreads aligned.",
    tags: ["blank page", "empty", "remove", "strip", "word", "duplex"],
  },
  {
    id: "binding-default",
    category: "Binding & Books",
    question: "Is spiral binding turned on by default?",
    answer:
      "No. Document Studio always opens in 'No Binding (Loose Sheets)' mode by default so unbound resumes, forms, and certificates aren't falsely flagged. You can switch to Spiral, Soft Binding, Hard Binding, Comb, Ring Binder, Corner Staple, or Booklet Fold anytime in one click.",
    tags: ["default", "unbound", "spiral", "loose sheets", "binding"],
  },
  {
    id: "spiral-vs-softbind",
    category: "Binding & Books",
    question: "How much margin do Spiral, Soft-Bind, and Hard-Bind thesis books need?",
    answer:
      "Spiral/Wire-O coils punch 8–11 mm from the edge and need 15–18 mm safe clearance so holes never perforate text. Glued soft-binding curves inward and needs 18 mm. Sewn or clamped university hard-bound theses need 22–26 mm on the spine side. Prepress visualizes the exact punch holes and glue curve live on every page.",
    tags: ["spiral", "softbind", "hardbind", "thesis", "gutter", "margin", "mm"],
  },
  {
    id: "duplex-mirroring",
    category: "Binding & Books",
    question: "How does double-sided (duplex) printing work with bound margins?",
    answer:
      "In double-sided mode, odd pages (front) bind on the left edge while even pages (back) bind on the right edge. Prepress automatically mirrors the binding danger zone onto alternating edges, lets you inspect facing odd/even spreads inside 3D Book view, and mirrors horizontal shifts automatically when exporting your Auto-Fixed PDF.",
    tags: ["duplex", "double sided", "even", "odd", "mirror", "spread"],
  },
  {
    id: "paper-gsm-spine",
    category: "Binding & Books",
    question: "How does Prepress calculate spine thickness and paper stock (gsm)?",
    answer:
      "Choose from six real paper weights (70 gsm economy copy up to 260 gsm photo/card stock) in Document Studio. Prepress multiplies your physical sheet count by real caliper thickness per sheet to estimate your finished book spine width in millimeters.",
    tags: ["gsm", "paper stock", "spine", "thickness", "80gsm", "100gsm"],
  },
  {
    id: "photo-studio-diff",
    category: "Photo Lab & DPI",
    question: "How is Photo Lab Studio different from Document Studio?",
    answer:
      "Uploading an image (or switching to Photo Lab mode) hides document binding, 3D Book, duplex, and imposition controls and switches to dedicated photography tools: 4×6, 5×7, 6×8, 8×10, 12×18 Poster, and Passport sizes, Borderless Fill vs 4 mm White Border, Crop Pan X/Y sliders, Brightness/Contrast, Natural/Warm/B&W studio looks, and Glossy/Luster/Matte finish sheen previews.",
    tags: ["photo", "photolab", "crop", "pan", "brightness", "contrast", "glossy", "matte"],
  },
  {
    id: "photo-16-9-crop",
    category: "Photo Lab & DPI",
    question: "Why do smartphone photos get cropped at photo labs?",
    answer:
      "Most phones shoot in 16:9 or 4:3, whereas standard photo lab prints like 4×6 in (3:2) and 8×10 in (4:5) have different aspect ratios. Printing borderless forces the lab machine to slice up to 17–25% off the edges. Prepress shows the exact crop loss percentage, lets you pan the framing with Crop Pan X/Y, or lets you add a crisp 4 mm white border so zero pixels are lost.",
    tags: ["16:9", "4x6", "5x7", "8x10", "crop", "aspect ratio", "smartphone", "border"],
  },
  {
    id: "photo-dpi",
    category: "Photo Lab & DPI",
    question: "What DPI do I need for sharp photo prints?",
    answer:
      "Photo minilabs (Fujifilm Frontier, Noritsu, DNP) print natively at 300 DPI. Between 240 and 300 DPI looks razor-sharp at normal hand-held distance; below 180 DPI photos can look soft or pixelated. Prepress calculates your exact effective DPI for the selected print size and suggests the safest lab size automatically.",
    tags: ["dpi", "resolution", "300 dpi", "blurry", "pixelated", "minilab"],
  },
  {
    id: "passport-8-up",
    category: "Photo Lab & DPI",
    question: "Can Prepress generate an 8-Up Passport photo sheet on 4×6 paper?",
    answer:
      "Yes! Select the Passport 8-Up preset (35×45 mm international or 2×2 in US) in Photo Lab Studio and click 'Export 8-Up 4×6 Passport Sheet'. Prepress renders a 300 DPI 4×6 inch sheet packed with crisp passport photos and subtle cut guides ready for any photo kiosk.",
    tags: ["passport", "8-up", "visa", "id photo", "4x6", "35x45"],
  },
  {
    id: "real-size-without-ar",
    category: "3D & Real Size",
    question: "How can I see my exact real physical print size without buggy WebXR AR?",
    answer:
      "Prepress solves real-size verification with three reliable browser tools that work everywhere: (1) WebGL 3D Desk places your real page beside a 145 mm metal pen, 85.6 mm bank card, and smartphone; (2) 1:1 Ruler lets you match any physical debit/ID card against your screen once to lock true millimeter scale with a drag-to-measure caliper; and (3) Camera Overlay works on any phone or webcam.",
    tags: ["ar", "real size", "1:1", "ruler", "credit card", "3d desk", "scale", "caliper"],
  },
  {
    id: "caliper-measure",
    category: "3D & Real Size",
    question: "Can I measure how big a single diagram or image will print on paper?",
    answer:
      "Yes. Open the '1:1 Ruler' tab in Studio, lock your display scale once using any physical bank or student ID card (85.6 × 54.0 mm), then drag a box across any image, chart, or heading on your sheet to read its exact printed width and height in millimeters and centimeters.",
    tags: ["measure", "diagram", "image size", "caliper", "mm", "cm"],
  },
  {
    id: "autofix-vector",
    category: "Auto-Fix & Export",
    question: "Does PDF Auto-Fix blur my text or preserve crisp vector quality?",
    answer:
      "For PDF files, Prepress Auto-Fix embeds your original PDF pages natively using vector page embedding (pdf-lib) rather than rasterizing them into blurry screenshots. Fonts, charts, and line art stay tack-sharp while being shifted safely clear of binding gutters and hardware roller zones.",
    tags: ["auto-fix", "vector", "quality", "blur", "pdf", "sharp"],
  },
  {
    id: "nudges-and-stamps",
    category: "Auto-Fix & Export",
    question: "What do X/Y Placement Nudges and Page Number Stamping do?",
    answer:
      "Inside Document Studio's 'Placement & nudges' panel, you can fine-tune horizontal (X) and vertical (Y) shifts by ±15 mm, mirror X shifts on duplex even pages, and optionally stamp clean page numbers inside the verified safe zone above the printer's bottom roller band.",
    tags: ["nudge", "shift", "offset", "stamp", "page numbers", "placement"],
  },
  {
    id: "free-tier-and-coins",
    category: "Plans & Coins",
    question: "How do Starter checks, Green Coins, and paid plans work?",
    answer:
      "Starter is free with verified daily checks and earns Green Coins on every verified document or photo. Collect enough Green Coins and redeem them anytime for an extra preflight check, or upgrade to Pro (500 checks/month) or Business (1,000 checks/month) for an ad-free workspace, higher coin rewards, and all 8 commercial tools unlocked.",
    tags: ["free", "daily", "coins", "green coins", "pro", "business", "pricing"],
  },
  {
    id: "shop-cost-card",
    category: "Plans & Coins",
    question: "How accurate is the Print Shop Cost Estimator and Counter Card?",
    answer:
      "You can edit per-page B&W rate, Color rate, binding fee, and currency (INR, USD, EUR, GBP) directly inside Studio's Print Cost Calculator. Prepress calculates exact physical sheets (factoring in duplex, imposition, and removed blank pages) and builds a copyable Print Shop Counter Card you can share directly with your print shop operator.",
    tags: ["cost", "price", "currency", "inr", "usd", "print shop", "counter card"],
  },
];

export default function FaqPage() {
  const { siteSettings } = usePrepress();
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [openIds, setOpenIds] = useState<string[]>(["privacy-upload"]);

  const resolvedFaqs = useMemo(() => {
    const p = siteSettings.pricing;
    const c = siteSettings.coins;
    return FAQ_ITEMS.map((item) =>
      item.id === "free-tier-and-coins"
        ? {
            ...item,
            answer: `Starter is free with ${p.starterDailyChecks} verified checks every day and earns +${c.freePerCheck} Green Coins on every check. Collect ${c.redeemCost} Green Coins and redeem them anytime for +1 extra check, or upgrade to Pro (${p.proMonthlyChecks.toLocaleString()} checks/month) or Business (${p.businessMonthlyChecks.toLocaleString()} checks/month) for an ad-free workspace, +${c.paidPerCheck} coins per check, and all 8 commercial Prepress tools unlocked.`,
          }
        : item
    );
  }, [siteSettings.coins, siteSettings.pricing]);

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resolvedFaqs.filter((item) => {
      const catMatch = selectedCategory === "All" || item.category === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, selectedCategory, resolvedFaqs]);

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1">
        <section className="max-w-[1040px] mx-auto px-5 sm:px-8 pt-12 pb-10 sm:pt-16">
          <div className="text-center space-y-4 max-w-2xl mx-auto">
            <span className="font-measure text-xs font-bold uppercase tracking-wider text-[#ea580c]">
              HELP CENTER & PRINT STANDARDS
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.035em] leading-[1.06] text-[#1d352a]">
              Frequently asked questions
            </h1>
            <p className="text-base text-[#52685d] leading-relaxed">
              Everything you need to know about millimeter margins, spiral & soft-binding gutters, 300 DPI photo crops, 1:1 real-size scale, and browser-private processing.
            </p>
          </div>

          <div className="mt-8 max-w-2xl mx-auto">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="size-5 text-[#64748b] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search FAQs (e.g. spiral margin, 12.7 mm footer, passport, privacy, DPI)..."
                aria-label="Search frequently asked questions"
                className="w-full h-13 pl-12 pr-11 rounded-full bg-white border border-[#cbd5e1] text-sm text-[#1d352a] placeholder:text-[#94a3b8] shadow-xs focus:outline-none focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/20 transition-all"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 size-7 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center text-[#64748b] cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-[#ea580c] text-white shadow-xs"
                        : "bg-white border border-[#dce7d8] text-[#475569] hover:border-[#16a34a] hover:text-[#1d352a]"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="max-w-[960px] mx-auto px-5 sm:px-8 pb-20 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#52685d] px-1">
            <span>
              Showing <strong className="text-[#1d352a]">{filteredFaqs.length}</strong> of{" "}
              {FAQ_ITEMS.length} answers
              {query.trim() ? ` for "${query.trim()}"` : ""}
            </span>
            {(query || selectedCategory !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("All");
                }}
                className="font-bold text-[#9a3412] hover:text-[#ea580c] cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>

          {filteredFaqs.length === 0 ? (
            <div className="rounded-3xl bg-white border border-[#dce7d8] p-12 text-center space-y-3">
              <h2 className="font-display text-lg font-bold text-[#1d352a]">
                No matching questions found
              </h2>
              <p className="text-sm text-[#52685d] max-w-md mx-auto">
                Try a shorter keyword like &ldquo;spiral&rdquo;, &ldquo;footer&rdquo;, &ldquo;DPI&rdquo;, &ldquo;passport&rdquo;, or &ldquo;privacy&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setSelectedCategory("All");
                }}
                className="mt-2 inline-flex items-center justify-center rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold px-5 py-2.5 cursor-pointer"
              >
                Show all FAQs
              </button>
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-[#dce7d8] p-6 sm:p-8 shadow-2xs">
              <Accordion
                value={openIds}
                onValueChange={(next) => setOpenIds(next as string[])}
                className="w-full"
              >
                {filteredFaqs.map((item) => (
                  <AccordionItem key={item.id} value={item.id}>
                    <AccordionTrigger className="text-left text-base font-bold text-[#1d352a] py-4 gap-4">
                      <span className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                        <span className="font-measure text-[10px] font-bold uppercase tracking-wider text-[#15803d] bg-[#ecfdf3] border border-[#bbf7d0] px-2 py-0.5 rounded-full w-fit shrink-0">
                          {item.category}
                        </span>
                        <span>{item.question}</span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-[#52685d] leading-relaxed pb-5">
                      {item.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          )}

          <div className="mt-8 rounded-3xl bg-white border border-[#dce7d8] p-7 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803d]">
                <Lock className="size-3.5" />
                <span>Zero server uploads</span>
              </div>
              <h2 className="font-display text-xl font-extrabold text-[#1d352a]">
                Want to test your document right now?
              </h2>
              <p className="text-sm text-[#52685d]">
                Drop a PDF, Word file, or Photo in Studio and see every margin and binding zone live.
              </p>
            </div>
            <Link
              href="/studio"
              className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-bold shadow-sm transition-colors shrink-0"
            >
              <span>Open Studio</span>
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
