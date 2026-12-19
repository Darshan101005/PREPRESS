"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Cookie, HardDrive, Lock, ShieldCheck } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { usePrepress } from "@/context/prepress-context";

export default function PrivacyPolicyPage() {
  const { openCookieModal } = usePrepress();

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
            Privacy Policy
          </h1>
          <p className="text-sm text-[#52685d]">
            Effective Date: 2026 · Built for 100% browser-private document verification.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-2">
            <Lock className="size-5 text-[#16a34a]" />
            <h2 className="font-display text-sm font-bold">Zero File Uploads</h2>
            <p className="text-xs text-[#52685d] leading-relaxed">
              PDFs, Word (.docx) files, and photos are parsed and fixed strictly inside your local browser memory.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-2">
            <HardDrive className="size-5 text-[#ea580c]" />
            <h2 className="font-display text-sm font-bold">Local Preferences Only</h2>
            <p className="text-xs text-[#52685d] leading-relaxed">
              Screen calibration, daily quota counter, and Green Coins live in your device local storage.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-2">
            <ShieldCheck className="size-5 text-[#16a34a]" />
            <h2 className="font-display text-sm font-bold">Granular Cookie Control</h2>
            <p className="text-xs text-[#52685d] leading-relaxed">
              You decide whether optional analytics or rewarded sponsor ads run in your session.
            </p>
          </div>
        </div>

        <article className="rounded-3xl bg-white border border-[#dce7d8] p-7 sm:p-9 space-y-6 text-sm text-[#3d5448] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1d352a]">
              1. Local Document Processing Guarantee
            </h2>
            <p>
              When you drop or select a PDF, Microsoft Word (.docx), or image file inside Prepress, all rendering, margin measurement, blank-page detection, and Auto-Fix PDF/image generation execute locally in your browser using client-side JavaScript and WebAssembly engines. Your document bytes are never uploaded to Prepress servers, never logged, and never shared with third-party AI or storage services.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1d352a]">
              2. Camera Access (Optional Scale Overlay)
            </h2>
            <p>
              If you choose to launch the optional Camera Paper Overlay in Studio, Prepress requests live video stream access strictly to display your document frame over your physical desk in real time. Video frames are never recorded, captured, or transmitted off your device, and the camera stream stops immediately when you switch tabs or press Stop Camera.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1d352a]">
              3. Cookies, Local Storage & Rewarded Sponsor Spots
            </h2>
            <p>
              Prepress uses essential browser local storage to remember your 1:1 credit-card screen calibration, selected currency, cookie consent choice, daily free run count, and Green Coins balance. Optional analytics and rewarded sponsor ad units (for free-tier visitors unlocking extra runs) are only active according to your Cookie Preferences.
            </p>
            <button
              type="button"
              onClick={openCookieModal}
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#fff5eb] border border-[#fdba74] px-4 py-2 text-xs font-bold text-[#9a3412] hover:bg-[#ffedd5] transition-colors cursor-pointer"
            >
              <Cookie className="size-3.5 text-[#ea580c]" />
              <span>Manage Cookie Preferences</span>
            </button>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-lg font-bold text-[#1d352a]">
              4. Billing & Subscriptions
            </h2>
            <p>
              Paid subscriptions (Pro and Business) are processed securely through our hosted payment partner. Prepress does not collect or store raw credit card numbers or banking credentials.
            </p>
          </section>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
