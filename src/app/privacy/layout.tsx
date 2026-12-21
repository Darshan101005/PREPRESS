import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — Zero-Upload Browser-Local Print Processing",
  description:
    "Read how Prepress processes your PDFs, Word documents, and photos strictly inside browser memory with zero file uploads and transparent account privacy practices.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyLayout({ children }: { children: React.ReactNode }) {
  return children;
}
