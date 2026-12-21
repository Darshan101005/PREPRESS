import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prepress — Browser-Private Print Preflight & Commercial CMYK Suite",
    short_name: "Prepress",
    description:
      "Verify PDF margins, Word (.docx) binding clearances, 300 DPI Photo Lab crops, CMYK soft-proofing, bleed marks, and 3D bound books 100% locally in your browser.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7faf5",
    theme_color: "#16a34a",
    categories: ["productivity", "utilities", "design", "graphics"],
    icons: [
      {
        src: "/assets/prepress-logo.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
  };
}
