import type { Metadata } from "next";
import React from "react";

export const metadata: Metadata = {
  title: "Frequently Asked Questions — Margins, Binding, DPI & Browser Privacy",
  description:
    "Answers to common print preflight questions: HP Inkjet 12.7 mm bottom roller clipping, A4 vs US Letter mismatches, spiral and hard-bind thesis gutters, 300 DPI photo lab crops, 1:1 card calibration, and zero-upload privacy.",
  keywords: [
    "print margin faq",
    "why bottom page numbers cut off when printing",
    "spiral binding margin mm",
    "thesis hard binding margin",
    "a4 vs letter printing issue",
    "photo print dpi requirements",
  ],
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "Prepress FAQs & Print Standards Guide",
    description:
      "Learn how to prevent clipped footers, unsafe spiral gutters, blurry 300 DPI crops, and A4/Letter scaling mistakes.",
    url: "/faq",
  },
};

const FAQ_JSONLD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: [
    {
      "@type": "Question",
      name: "Are my PDFs, Word documents, or photos ever uploaded to a server?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Never. Every file dropped into Prepress stays strictly inside browser memory. Page rendering, millimeter margin checks, blank-page detection, 3D desk previews, and Auto-Fix PDF or photo exports execute locally with zero server uploads.",
      },
    },
    {
      "@type": "Question",
      name: "Why do bottom page numbers disappear on home and campus printers?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Many consumer inkjets such as HP DeskJet and Smart Tank printers hold the bottom 12.7 mm (0.5 in) of the sheet under feed rollers, preventing ink from printing in that zone and slicing off footers or page numbers.",
      },
    },
    {
      "@type": "Question",
      name: "How much margin do Spiral, Soft-Bind, and Hard-Bind thesis books need?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Spiral and Wire-O coils need 15–18 mm safe clearance, glued soft-binding needs 18 mm, and sewn or clamped university hard-bound theses need 22–26 mm on the spine side.",
      },
    },
    {
      "@type": "Question",
      name: "What DPI do I need for sharp photo prints?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "Commercial photo minilabs print natively at 300 DPI. Between 240 and 300 DPI looks razor-sharp at normal hand-held viewing distance, while below 180 DPI photos can appear soft or pixelated.",
      },
    },
    {
      "@type": "Question",
      name: "Does PDF Auto-Fix blur my text or preserve crisp vector quality?",
      acceptedAnswer: {
        "@type": "Answer",
        text: "For PDF files, Prepress Auto-Fix embeds your original PDF pages natively using vector page embedding rather than rasterizing them, keeping fonts, charts, and line art sharp while shifting content clear of binding gutters and roller strips.",
      },
    },
  ],
};

export default function FaqLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSONLD) }}
      />
      {children}
    </>
  );
}
