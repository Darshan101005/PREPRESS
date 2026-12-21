import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Refund Policy",
  description:
    "Prepress Refund Policy: eligible refund requests are processed within 7 business working days when usage is within 10% of plan quota (30-day window for yearly plans).",
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
