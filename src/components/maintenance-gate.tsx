"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { Wrench, X } from "lucide-react";
import { PrepressLogo } from "./brand-assets";
import {
  isMaintenanceActiveNow,
  SiteSettings,
} from "@/lib/site-settings-types";

export function MaintenanceGate({
  maintenance,
  supportEmail,
}: {
  maintenance: SiteSettings["maintenance"];
  supportEmail: string;
}) {
  const pathname = usePathname() || "/";
  const [dismissedBanner, setDismissedBanner] = useState(false);

  if (pathname.startsWith("/admin")) return null;
  if (!isMaintenanceActiveNow(maintenance)) return null;

  const isLanding = pathname === "/";

  if (isLanding) {
    if (dismissedBanner) return null;
    return (
      <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
        <div className="relative w-full max-w-md rounded-2xl border border-[#fdba74] bg-white p-5 shadow-2xl flex items-start gap-3.5">
          <div className="size-10 rounded-xl bg-[#fff5eb] border border-[#fdba74] flex items-center justify-center shrink-0">
            <Wrench className="size-5 text-[#ea580c]" />
          </div>
          <div className="min-w-0 pr-5 space-y-1">
            <div className="text-sm font-extrabold text-[#1d352a]">Scheduled Maintenance</div>
            <p className="text-xs text-[#52685d] leading-relaxed">{maintenance.message}</p>
          </div>
          <button
            type="button"
            aria-label="Dismiss maintenance notice"
            onClick={() => setDismissedBanner(true)}
            className="absolute top-3 right-3 size-7 rounded-lg hover:bg-[#f1f5f9] flex items-center justify-center text-[#64748b] cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#f7faf5] via-white to-[#fff7ed] flex items-center justify-center p-6">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-[#dce7d8] shadow-xl p-8 sm:p-10 text-center space-y-5">
        <div className="flex items-center justify-center gap-2.5">
          <PrepressLogo size={42} />
          <span className="font-display text-2xl font-extrabold text-[#1d352a]">Prepress</span>
        </div>

        <div className="mx-auto size-16 rounded-2xl bg-[#fff5eb] border border-[#fdba74] flex items-center justify-center">
          <Wrench className="size-8 text-[#ea580c]" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-[#fff5eb] border border-[#fdba74] px-3.5 py-1 text-xs font-bold text-[#9a3412]">
          <span className="size-2 rounded-full bg-[#ea580c] animate-pulse" />
          Under Maintenance
        </div>

        <h1 className="font-display text-3xl font-extrabold text-[#1d352a] tracking-tight">
          We will be right back
        </h1>

        <p className="text-sm text-[#52685d] leading-relaxed max-w-md mx-auto">
          {maintenance.message}
        </p>

        {supportEmail && (
          <p className="text-xs text-[#52685d] pt-2">
            Need urgent assistance? Contact{" "}
            <a
              href={`mailto:${supportEmail}`}
              className="font-bold text-[#ea580c] hover:underline"
            >
              {supportEmail}
            </a>
          </p>
        )}
      </div>
    </div>
  );
}
