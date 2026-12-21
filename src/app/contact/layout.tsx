import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us — Support, Print Shop Inquiries & Refunds",
  description:
    "Contact the Prepress support team for print workflow assistance, commercial shop questions, billing inquiries, or refund requests.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact Us | Prepress",
    description:
      "Send a direct support ticket to the Prepress team for print standards, account, or billing help.",
    url: "/contact",
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
