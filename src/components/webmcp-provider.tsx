"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getToolBySlug, PREPRESS_TOOLS, TOOL_CATEGORIES } from "@/lib/tools-catalog";
import { PAPER_STOCKS } from "@/lib/print-standards";
import { computePlanPricing } from "@/lib/site-settings-types";

interface WebMcpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: {
    readOnlyHint?: boolean;
  };
  execute: (args: Record<string, unknown>) => Promise<string> | string;
}

interface ModelContextApi {
  registerTool?: (tool: WebMcpToolDefinition) => Promise<void> | void;
  unregisterTool?: (name: string) => Promise<void> | void;
}

declare global {
  interface Document {
    modelContext?: ModelContextApi;
  }
  interface Navigator {
    modelContext?: ModelContextApi;
  }
}

const ALLOWED_STATIC_PATHS = new Set([
  "/",
  "/studio",
  "/tools",
  "/pricing",
  "/faq",
  "/contact",
  "/privacy",
  "/terms",
  "/refund-policy",
]);

function getModelContext(): ModelContextApi | null {
  if (typeof window === "undefined") return null;
  if (typeof document !== "undefined" && document.modelContext?.registerTool) {
    return document.modelContext;
  }
  if (typeof navigator !== "undefined" && navigator.modelContext?.registerTool) {
    return navigator.modelContext;
  }
  return null;
}

export function WebMcpProvider() {
  const router = useRouter();

  useEffect(() => {
    const mc = getModelContext();
    if (!mc || typeof mc.registerTool !== "function") return;

    const origin = window.location.origin;

    const tools: WebMcpToolDefinition[] = [
      {
        name: "list_prepress_tools",
        description:
          "Returns the complete inventory of Prepress browser-private print preflight tools, including exact count, categories, accepted file formats, outputs, Studio modes, and direct URLs. Optionally filter by category or keyword.",
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: "object",
          properties: {
            category: {
              type: "string",
              description: `Optional category filter. One of: ${TOOL_CATEGORIES.join(", ")}`,
            },
            query: {
              type: "string",
              description: "Optional keyword search across tool titles, descriptions, and features.",
            },
          },
        },
        execute: async (args) => {
          const cat = typeof args?.category === "string" ? args.category.trim().toLowerCase() : "";
          const q = typeof args?.query === "string" ? args.query.trim().toLowerCase() : "";

          const filtered = PREPRESS_TOOLS.filter((tool) => {
            if (cat && cat !== "all" && tool.category.toLowerCase() !== cat) return false;
            if (!q) return true;
            return (
              tool.title.toLowerCase().includes(q) ||
              tool.description.toLowerCase().includes(q) ||
              tool.category.toLowerCase().includes(q) ||
              tool.slug.toLowerCase().includes(q) ||
              tool.highlights.some((h) => h.toLowerCase().includes(q))
            );
          });

          return JSON.stringify(
            {
              site: "Prepress",
              privacy: "100% browser-local execution with zero file uploads",
              totalCommercialTools: PREPRESS_TOOLS.length,
              matchedToolsCount: filtered.length,
              studioWorkspaces: [
                {
                  name: "Document Preflight Studio",
                  url: `${origin}/studio`,
                  inputs: "PDF, DOCX",
                  views: ["2D Blueprint", "3D Book", "3D Desk", "1:1 Ruler", "Camera Overlay"],
                },
                {
                  name: "Photo Lab Studio",
                  url: `${origin}/studio?mode=photo`,
                  inputs: "JPG, JPEG, PNG, WebP",
                  features: ["300 DPI Check", "Borderless vs 4 mm White Border", "Crop Pan X/Y", "8-Up Passport Sheet"],
                },
              ],
              categories: TOOL_CATEGORIES,
              tools: filtered.map((t) => ({
                slug: t.slug,
                title: t.title,
                shortTitle: t.shortTitle,
                category: t.category,
                badge: t.badge,
                inputs: t.inputs,
                output: t.output,
                description: t.description,
                highlights: t.highlights,
                url: `${origin}/tools/${t.slug}`,
              })),
            },
            null,
            2
          );
        },
      },
      {
        name: "get_prepress_tool_details",
        description:
          "Returns full specifications, supported file formats, output type, highlights, and direct URL for a single Prepress tool by slug.",
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: "object",
          properties: {
            slug: {
              type: "string",
              enum: PREPRESS_TOOLS.map((t) => t.slug),
              description: "Unique slug of the Prepress tool.",
            },
          },
          required: ["slug"],
        },
        execute: async (args) => {
          const slug = typeof args?.slug === "string" ? args.slug.trim() : "";
          const tool = getToolBySlug(slug);
          if (!tool) {
            return JSON.stringify({
              error: `Tool '${slug}' not found.`,
              availableSlugs: PREPRESS_TOOLS.map((t) => t.slug),
            });
          }
          return JSON.stringify(
            {
              ...tool,
              url: `${origin}/tools/${tool.slug}`,
              processing: "Browser-local (zero server upload)",
            },
            null,
            2
          );
        },
      },
      {
        name: "list_printer_and_paper_standards",
        description:
          "Returns Prepress supported paper stocks (GSM and caliper mm/sheet), standard printer hardware non-printable borders, and safe binding gutter clearances.",
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: "object",
          properties: {},
        },
        execute: async () => {
          return JSON.stringify(
            {
              paperStocks: PAPER_STOCKS.map((s) => ({
                id: s.id,
                label: s.label,
                gsm: s.gsm,
                mmPerSheet: s.mmPerSheet,
                category: s.category,
              })),
              printerSafeMargins: [
                { profile: "Standard Printer (Safe 5 mm)", topMm: 5, rightMm: 5, bottomMm: 5, leftMm: 5 },
                { profile: "HP Inkjet (Bottom Roller 12.7 mm)", topMm: 3.5, rightMm: 3.5, bottomMm: 12.7, leftMm: 3.5 },
                { profile: "Commercial Offset / Press", bleedMm: 3, maxTacPercent: 300, recommendedDpi: 300 },
              ],
              bindingClearancesMm: {
                looseSheets: 0,
                spiralWireO: "15-18 mm",
                softBindingPerfect: "18 mm",
                hardBindingThesis: "22-26 mm",
                bookletSaddleStitch: "12 mm + creep compensation",
              },
            },
            null,
            2
          );
        },
      },
      {
        name: "calculate_book_spine",
        description:
          "Calculates exact book spine thickness in millimeters and inches from page count, paper weight (GSM), binding style (paperback or hardcover), and single/double-sided printing.",
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: "object",
          properties: {
            pageCount: {
              type: "number",
              description: "Total interior page count (e.g. 120).",
            },
            gsm: {
              type: "number",
              description: "Paper weight in GSM (e.g. 70, 80, 100, 130, 170). Defaults to 80.",
            },
            bindingType: {
              type: "string",
              enum: ["paperback", "hardcover"],
              description: "Book binding style. Defaults to paperback.",
            },
            duplex: {
              type: "boolean",
              description: "True for double-sided printing (2 pages per physical sheet). Defaults to true.",
            },
          },
          required: ["pageCount"],
        },
        execute: async (args) => {
          const pages = Math.max(1, Math.round(Number(args?.pageCount) || 1));
          const gsm = Number(args?.gsm) || 80;
          const bindingType = args?.bindingType === "hardcover" ? "hardcover" : "paperback";
          const duplex = args?.duplex !== false;

          const matchedStock =
            PAPER_STOCKS.find((s) => s.gsm === gsm) ||
            PAPER_STOCKS.reduce((closest, curr) =>
              Math.abs(curr.gsm - gsm) < Math.abs(closest.gsm - gsm) ? curr : closest
            );

          const physicalSheets = duplex ? Math.ceil(pages / 2) : pages;
          const interiorBlockMm = physicalSheets * matchedStock.mmPerSheet;
          const coverAllowanceMm = bindingType === "hardcover" ? 5.0 : 0.6;
          const totalSpineMm = Number((interiorBlockMm + coverAllowanceMm).toFixed(2));
          const totalSpineIn = Number((totalSpineMm / 25.4).toFixed(3));

          return JSON.stringify(
            {
              pageCount: pages,
              physicalSheets,
              duplex,
              bindingType,
              paperStockUsed: matchedStock.label,
              mmPerSheet: matchedStock.mmPerSheet,
              interiorBlockMm: Number(interiorBlockMm.toFixed(2)),
              coverAllowanceMm,
              totalSpineMm,
              totalSpineInches: totalSpineIn,
              toolUrl: `${origin}/tools/spine-calculator`,
            },
            null,
            2
          );
        },
      },
      {
        name: "calculate_photo_effective_dpi",
        description:
          "Computes the true minimum-dimension effective DPI for printing a digital photo at a target physical print size in inches, and returns a commercial minilab print sharpness rating.",
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: "object",
          properties: {
            pixelWidth: { type: "number", description: "Image width in pixels." },
            pixelHeight: { type: "number", description: "Image height in pixels." },
            printWidthInches: { type: "number", description: "Target print width in inches (e.g. 6)." },
            printHeightInches: { type: "number", description: "Target print height in inches (e.g. 4)." },
          },
          required: ["pixelWidth", "pixelHeight", "printWidthInches", "printHeightInches"],
        },
        execute: async (args) => {
          const pxW = Math.max(1, Number(args?.pixelWidth) || 0);
          const pxH = Math.max(1, Number(args?.pixelHeight) || 0);
          const inW = Math.max(0.1, Number(args?.printWidthInches) || 1);
          const inH = Math.max(0.1, Number(args?.printHeightInches) || 1);

          const dpiX = pxW / inW;
          const dpiY = pxH / inH;
          const effectiveDpi = Math.round(Math.min(dpiX, dpiY));

          let verdict = "Low resolution — likely visibly pixelated or soft";
          if (effectiveDpi >= 300) verdict = "Optimal commercial photo lab quality (300+ DPI)";
          else if (effectiveDpi >= 240) verdict = "Sharp print quality for standard hand-held viewing";
          else if (effectiveDpi >= 180) verdict = "Acceptable for posters or arm's-length viewing";

          return JSON.stringify(
            {
              pixelDimensions: `${pxW} × ${pxH} px`,
              targetPrintInches: `${inW} × ${inH} in`,
              horizontalDpi: Math.round(dpiX),
              verticalDpi: Math.round(dpiY),
              effectiveDpi,
              verdict,
              toolUrl: `${origin}/tools/dpi-checker`,
            },
            null,
            2
          );
        },
      },
      {
        name: "get_plans_and_pricing",
        description:
          "Fetches live Prepress subscription plans (Starter, Pro, Business), monthly/yearly INR and USD pricing, daily/monthly check limits, and Green Coins reward rules.",
        annotations: { readOnlyHint: true },
        inputSchema: {
          type: "object",
          properties: {
            currency: {
              type: "string",
              enum: ["INR", "USD"],
              description: "Preferred currency for pricing breakdown. Defaults to INR.",
            },
          },
        },
        execute: async (args) => {
          const currency = args?.currency === "USD" ? "USD" : "INR";
          const res = await fetch("/api/site-settings", { cache: "no-store" });
          const data = await res.json();
          const settings = data.settings;
          const p = settings.pricing;
          const c = settings.coins;

          return JSON.stringify(
            {
              currency,
              noAutopay: true,
              plans: {
                starter: {
                  price: 0,
                  checks: `${p.starterDailyChecks} / day`,
                  coinsPerCheck: c.freePerCheck,
                  adFree: false,
                },
                pro: {
                  ...computePlanPricing("pro", currency, p),
                  checks: `${p.proMonthlyChecks} / month`,
                  coinsPerCheck: c.paidPerCheck,
                  adFree: true,
                },
                business: {
                  ...computePlanPricing("business", currency, p),
                  checks: `${p.businessMonthlyChecks} / month`,
                  coinsPerCheck: c.paidPerCheck,
                  adFree: true,
                },
              },
              greenCoins: {
                redeemCostForExtraCheck: c.redeemCost,
                freePerCheck: c.freePerCheck,
                paidPerCheck: c.paidPerCheck,
              },
              pricingUrl: `${origin}/pricing`,
            },
            null,
            2
          );
        },
      },
      {
        name: "navigate_to_prepress_page",
        description:
          "Opens a Prepress public page or specific commercial tool inside the current browser tab.",
        inputSchema: {
          type: "object",
          properties: {
            path: {
              type: "string",
              description:
                "Target route path such as '/studio', '/tools', '/tools/rgb-to-cmyk', '/pricing', '/faq', or '/contact'.",
            },
          },
          required: ["path"],
        },
        execute: async (args) => {
          const rawPath = typeof args?.path === "string" ? args.path.trim() : "";
          const isValidTool =
            rawPath.startsWith("/tools/") && Boolean(getToolBySlug(rawPath.slice("/tools/".length)));

          if (!ALLOWED_STATIC_PATHS.has(rawPath) && !isValidTool) {
            return JSON.stringify({
              ok: false,
              error: `Unsupported path '${rawPath}'.`,
              allowedPaths: [
                ...Array.from(ALLOWED_STATIC_PATHS),
                ...PREPRESS_TOOLS.map((t) => `/tools/${t.slug}`),
              ],
            });
          }

          router.push(rawPath);
          return JSON.stringify({ ok: true, navigatedTo: `${origin}${rawPath}` });
        },
      },
    ];

    for (const tool of tools) {
      try {
        void mc.registerTool(tool);
      } catch {}
    }

    return () => {
      if (typeof mc.unregisterTool !== "function") return;
      for (const tool of tools) {
        try {
          void mc.unregisterTool(tool.name);
        } catch {}
      }
    };
  }, [router]);

  return null;
}
