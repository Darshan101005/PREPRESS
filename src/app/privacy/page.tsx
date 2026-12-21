"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, Cookie } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { MarkdownView } from "@/components/markdown-view";
import { Shimmer } from "@/components/ui/shimmer";
import { usePrepress } from "@/context/prepress-context";

export default function PrivacyPolicyPage() {
  const { openCookieModal, siteSettings, settingsLoaded } = usePrepress();

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1 max-w-[920px] w-full mx-auto px-5 sm:px-8 py-12 space-y-6">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#52685d] hover:text-[#16a34a]"
        >
          <ArrowLeft className="size-4" />
          <span>Back to Home</span>
        </Link>

        <article className="rounded-3xl bg-white border border-[#dce7d8] p-7 sm:p-10 shadow-2xs space-y-6">
          {!settingsLoaded ? (
            <div className="space-y-4">
              <Shimmer className="h-8 w-56" />
              <Shimmer className="h-4 w-full" />
              <Shimmer className="h-4 w-11/12" />
              <Shimmer className="h-6 w-64 mt-4" />
              <Shimmer className="h-4 w-full" />
              <Shimmer className="h-4 w-4/5" />
            </div>
          ) : (
            <MarkdownView content={siteSettings.legal.privacyMarkdown} />
          )}

          <div className="pt-4 border-t border-[#edf3eb]">
            <button
              type="button"
              onClick={openCookieModal}
              className="inline-flex items-center gap-2 rounded-full bg-[#fff5eb] border border-[#fdba74] px-4 py-2 text-xs font-bold text-[#9a3412] hover:bg-[#ffedd5] transition-colors cursor-pointer"
            >
              <Cookie className="size-3.5 text-[#ea580c]" />
              <span>Manage Cookie Preferences</span>
            </button>
          </div>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
