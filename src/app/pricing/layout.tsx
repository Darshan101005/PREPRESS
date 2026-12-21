import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pricing & Plans — Free Starter, Pro & Business Prepress",
  description:
    "Start free with daily browser-private print checks and Green Coins. Upgrade to Pro or Business for ad-free workspaces, up to 1,000 monthly checks, and all 8 commercial CMYK prepress tools with zero autopay.",
  keywords: [
    "prepress pricing",
    "pdf preflight software plans",
    "print shop preflight pricing india",
    "browser private prepress subscription",
  ],
  alternates: { canonical: "/pricing" },
  openGraph: {
    title: "Pricing & Plans | Prepress",
    description:
      "Transparent Starter, Pro, and Business plans for everyday print checks and commercial print shops with zero autopay.",
    url: "/pricing",
  },
};

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
