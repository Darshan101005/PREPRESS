import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans, IBM_Plex_Mono } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PrepressProvider } from "@/context/prepress-context";
import { RootJsonLd } from "@/components/seo-jsonld";
import { WebMcpProvider } from "@/components/webmcp-provider";
import { GoogleAnalyticsRouteTracker } from "@/components/google-analytics";
import "./globals.css";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://tryprepress.xyz").replace(/\/$/, "");
const GA_MEASUREMENT_ID = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || "").trim();

const bricolage = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-measure",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const viewport: Viewport = {
  themeColor: "#16a34a",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Prepress — Browser-Private PDF Preflight, CMYK Proofing, 3D Book & Print Check",
    template: "%s | Prepress",
  },
  description:
    "Check PDF margins, Word (.docx) spiral & thesis binding gutters, 300 DPI Photo Lab crops, RGB to CMYK, Ink TAC, Bleed & Crop Marks, Booklet Imposition, and Book Spine width 100% inside your browser with zero file uploads.",
  applicationName: "Prepress",
  appleWebApp: {
    capable: true,
    title: "Prepress",
    statusBarStyle: "default",
  },
  authors: [{ name: "Prepress", url: SITE_URL }],
  creator: "Prepress",
  publisher: "Prepress",
  category: "Print Production & Design Software",
  keywords: [
    "prepress",
    "online pdf preflight",
    "print ready pdf checker",
    "browser private pdf preflight",
    "pdf margin checker",
    "spiral binding margin checker",
    "thesis hard binding gutter calculator",
    "hp inkjet bottom margin 12.7mm",
    "a4 vs us letter print check",
    "rgb to cmyk pdf converter",
    "cmyk soft proofer fogra39 swop gracol",
    "total ink coverage tac checker",
    "pdf effective dpi checker",
    "300 dpi photo print checker",
    "passport photo 8 up 4x6 sheet maker",
    "add bleed and crop marks to pdf",
    "mirror bleed generator online",
    "pdf trimbox bleedbox checker",
    "packaging dieline cutcontour checker",
    "vector ean-13 barcode pdf 100k",
    "book spine width calculator kdp",
    "booklet saddle stitch imposition pdf",
    "pure k black grayscale pdf converter",
    "1:1 screen ruler credit card calibration",
    "3d book spread preview online",
    "docx print margin checker",
    "print shop cost calculator india",
    "commercial offset press preflight",
  ],
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Prepress",
    title: "Prepress — Browser-Private PDF Preflight, CMYK Proofing & 3D Real-Size Print Check",
    description:
      "Inspect PDF margins, Word binding gutters, 300 DPI Photo Lab crops, RGB→CMYK, Ink TAC, Bleed & Crop Marks, and Booklet Imposition 100% locally in your browser.",
    images: [
      {
        url: "/assets/prepress-logo.png",
        width: 192,
        height: 192,
        alt: "Prepress Browser-Private Print Preflight",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "Prepress — Browser-Private Print Preflight & CMYK Tools",
    description:
      "Verify PDF margins, spiral/thesis binding, 300 DPI photos, RGB to CMYK, bleed marks, and book spines locally in your browser with zero uploads.",
    images: ["/assets/prepress-logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  other: {
    webmcp: "supported",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${bricolage.variable} ${jakarta.variable} ${plexMono.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        {GA_MEASUREMENT_ID && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());if(!window.location.pathname.startsWith('/admin')){gtag('config','${GA_MEASUREMENT_ID}');}`}
            </Script>
          </>
        )}
        <RootJsonLd />
        <TooltipProvider>
          <Suspense fallback={null}>
            {GA_MEASUREMENT_ID && <GoogleAnalyticsRouteTracker measurementId={GA_MEASUREMENT_ID} />}
            <PrepressProvider>
              <WebMcpProvider />
              {children}
            </PrepressProvider>
          </Suspense>
        </TooltipProvider>
        <Analytics />
      </body>
    </html>
  );
}
