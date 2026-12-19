"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

export default function TermsOfServicePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1 max-w-[920px] w-full mx-auto px-5 sm:px-8 py-12 space-y-8">
        <div className="space-y-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#52685d] hover:text-[#16a34a]"
          >
            <ArrowLeft className="size-4" />
            <span>Back to Home</span>
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1d352a]">
            Terms of Service
          </h1>
          <p className="text-sm text-[#52685d]">
            Effective Date: 2026 · Clear rules for using Prepress Studio.
          </p>
        </div>

        <article className="rounded-3xl bg-white border border-[#dce7d8] p-7 sm:p-9 space-y-6 text-sm text-[#3d5448] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1d352a]">
              1. Service Scope & Print Verification
            </h2>
            <p>
              Prepress provides browser-based preflight diagnostics, binding-clearance visualization, physical scale references, and Auto-Fix PDF/Photo exports based on ISO 216, ANSI, consumer inkjet/laser margin specifications, and photo-lab print aspect standards. Because real-world printer drivers, paper tray skew, and local print-shop settings vary, always review your exported file and verify a single test sheet before committing to large commercial print runs.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1d352a]">
              2. Your Content Ownership
            </h2>
            <p>
              You retain 100% ownership and copyright of every document and photograph you inspect in Prepress. Because files never leave your browser, Prepress claims no license or rights over your work.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1d352a]">
              3. Free Tier, Green Coins & Subscriptions
            </h2>
            <p>
              Starter users receive 3 free daily preflight runs, with optional bonus runs unlocked through earned Green Coins or rewarded sponsor spots. Paid subscriptions (Pro and Business) are billed monthly or annually and may be cancelled before the next renewal date. Green Coins are in-app usage rewards with no cash value.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1d352a]">
              4. Cost Estimates
            </h2>
            <p>
              Print-shop cost estimates displayed in Studio use your editable rate card (per-page B&W, Color, and binding fees) across USD, INR, EUR, and GBP. Estimates are planning aids and may differ from your local print shop pricing.
            </p>
          </section>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
