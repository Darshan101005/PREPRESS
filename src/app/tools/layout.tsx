import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "8 Commercial Prepress Tools — CMYK, Ink TAC, DPI, Bleed, Spine & Booklet",
  description:
    "Browser-private commercial print tools: RGB to CMYK converter, Ink Coverage & TAC heatmap, Effective DPI checker, Bleed & Crop Marks, Packaging Dieline & EAN-13 barcode, Book Spine calculator, Booklet Imposer, and Pure K-Black converter.",
  keywords: [
    "commercial prepress tools",
    "rgb to cmyk pdf online",
    "ink coverage tac checker",
    "pdf bleed and crop marks generator",
    "booklet imposition saddle stitch",
    "book spine calculator kdp",
    "packaging dieline cutcontour audit",
    "pure k black grayscale pdf",
  ],
  alternates: { canonical: "/tools" },
  openGraph: {
    title: "8 Commercial Prepress Tools | Prepress",
    description:
      "Run RGB→CMYK proofing, Ink TAC heatmaps, DPI audits, Bleed & Crop Marks, Booklet Imposition, and Spine templates locally in your browser.",
    url: "/tools",
  },
};

export default function ToolsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
