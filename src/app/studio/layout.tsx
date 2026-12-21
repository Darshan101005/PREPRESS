import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Preflight Studio — PDF, Word (.docx) & 300 DPI Photo Print Proofing",
  description:
    "Drop any PDF, Microsoft Word (.docx), or Photo to inspect exact millimeter printer margins, spiral and thesis binding gutters, 3D bound books, WebGL desk scale, 1:1 credit-card ruler, and Auto-Fix locally in your browser.",
  keywords: [
    "pdf preflight studio",
    "docx margin checker",
    "3d book spread preview",
    "spiral binding margin simulator",
    "1:1 screen ruler calibration",
    "photo lab 300 dpi checker",
    "passport 8-up photo sheet",
    "print shop cost calculator",
  ],
  alternates: { canonical: "/studio" },
  openGraph: {
    title: "Preflight Studio | Prepress",
    description:
      "Inspect PDF margins, Word binding clearances, 3D bound books, and 300 DPI Photo Lab crops 100% locally in your browser.",
    url: "/studio",
  },
};

export default function StudioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
