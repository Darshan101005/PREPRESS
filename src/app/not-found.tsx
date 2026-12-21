import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

export const metadata: Metadata = {
  title: "Page not found | Prepress",
};

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1 flex items-center justify-center px-5 py-20 sm:py-28">
        <div className="max-w-md w-full mx-auto text-center space-y-5">
          <p className="font-display text-8xl sm:text-[120px] font-extrabold tracking-tight leading-none text-[#1d352a]">
            404
          </p>

          <div className="space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1d352a]">
              Page not found
            </h1>
            <p className="text-sm sm:text-base text-[#52685d] leading-relaxed">
              The page you are looking for does not exist or has been moved.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center h-11 px-6 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-bold transition-colors"
            >
              Back to Home
            </Link>
            <Link
              href="/studio"
              className="inline-flex items-center justify-center h-11 px-6 rounded-full bg-white border border-[#cde0ca] hover:border-[#16a34a] text-[#1d352a] text-sm font-bold transition-colors"
            >
              Open Studio
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
