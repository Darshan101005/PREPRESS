import React from "react";
import { PREPRESS_TOOLS, PrepressToolMeta } from "@/lib/tools-catalog";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://tryprepress.xyz").replace(/\/$/, "");

export function RootJsonLd() {
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Prepress",
        url: SITE_URL,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/assets/prepress-logo.png`,
          width: 192,
          height: 192,
        },
        email: "support@tryprepress.xyz",
        contactPoint: [
          {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: "support@tryprepress.xyz",
            url: `${SITE_URL}/contact`,
            availableLanguage: ["English"],
          },
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        url: SITE_URL,
        name: "Prepress",
        description:
          "Browser-private print preflight studio, 3D real-size proofing, Photo Lab 300 DPI verification, and 8 commercial CMYK prepress tools.",
        publisher: { "@id": `${SITE_URL}/#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/faq?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${SITE_URL}/#app`,
        name: "Prepress Studio",
        applicationCategory: "DesignApplication",
        applicationSubCategory: "Print Preflight & Commercial Prepress Software",
        operatingSystem: "Web Browser (Chrome, Safari, Firefox, Edge)",
        url: `${SITE_URL}/studio`,
        description:
          "100% browser-local PDF, Word (.docx), and Photo Lab print preflight software with 2D millimeter blueprints, 3D bound book spreads, WebGL 3D desk scaling, 1:1 credit-card ruler calibration, vector Auto-Fix, and 8 commercial CMYK tools.",
        offers: [
          {
            "@type": "Offer",
            name: "Starter Plan",
            price: "0",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          },
          {
            "@type": "Offer",
            name: "Pro Plan",
            price: "2",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          },
          {
            "@type": "Offer",
            name: "Business Plan",
            price: "5",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          },
        ],
        featureList: [
          "Browser-private zero-upload PDF, DOCX, and Photo preflight",
          "2D millimeter hardware margin and 12.7 mm HP Inkjet roller strip check",
          "Spiral, soft-bind, and hard-bind thesis gutter simulation with duplex mirroring",
          "Interactive 3D bound book spread viewer and WebGL 3D desk real-size scale",
          "1:1 credit-card calibrated screen ruler and drag-to-measure caliper",
          "RGB to CMYK soft-proofer and DeviceCMYK PDF exporter (FOGRA39, SWOP v2, GRACoL)",
          "CMYK Ink Coverage & TAC heatmap with C/M/Y/K plate separation viewer",
          "PDF & Photo effective 300 DPI checker and 8-Up passport sheet generator",
          "Mirror-Bleed and 4-plate registration crop marks with TrimBox & BleedBox",
          "Packaging dieline, CutContour spot plate audit, and 100% K EAN-13 barcode generator",
          "Paperback, hardcover, and Amazon KDP book spine & full-cover template PDF generator",
          "Booklet 4-page signature saddle-stitch imposer with creep compensation",
          "Pure 1-channel DeviceGray K-Black PDF converter",
        ],
      },
      {
        "@type": "ItemList",
        "@id": `${SITE_URL}/tools#list`,
        name: "Prepress Commercial Prepress Tools",
        numberOfItems: PREPRESS_TOOLS.length,
        itemListElement: PREPRESS_TOOLS.map((tool, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: tool.title,
          url: `${SITE_URL}/tools/${tool.slug}`,
          description: tool.description,
        })),
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export function ToolJsonLd({ tool }: { tool: PrepressToolMeta }) {
  const toolUrl = `${SITE_URL}/tools/${tool.slug}`;
  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: `${tool.title} — Prepress`,
        url: toolUrl,
        applicationCategory: "DesignApplication",
        operatingSystem: "Web Browser",
        description: tool.description,
        featureList: tool.highlights,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
          availability: "https://schema.org/InStock",
        },
        provider: {
          "@type": "Organization",
          name: "Prepress",
          url: SITE_URL,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tools", item: `${SITE_URL}/tools` },
          { "@type": "ListItem", position: 3, name: tool.shortTitle, item: toolUrl },
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}
