"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, Lock, Menu, Sparkles, X, Zap } from "lucide-react";
import { usePrepress } from "@/context/prepress-context";
import { GoldCoin3D, PrepressLogo } from "./brand-assets";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/studio", label: "Preflight Studio" },
  { href: "/#real-size", label: "3D & Real-Size" },
  { href: "/#eco-coins", label: "Green Coins" },
  { href: "/#standards", label: "Print Standards" },
  { href: "/pricing", label: "Upgrade" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { usage, hydrated, remainingChecks, openEcoModal, openUnlockModal } = usePrepress();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-40 glass-bar">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-[74px] flex items-center justify-between gap-4">
        {/* Paper-with-Orange-and-Green-Correction Logo */}
        <Link href="/" className="flex items-center gap-3 group shrink-0">
          <div className="transition-transform duration-200 group-hover:scale-105">
            <PrepressLogo size={42} />
          </div>
          <div>
            <span className="font-display text-xl font-extrabold tracking-[-0.03em] text-[#1d352a] block leading-none">
              Prepress
            </span>
            <span className="text-[11px] font-medium text-[#52685d] block mt-1 leading-none">
              Print Proof Studio
            </span>
          </div>
        </Link>

        {/* Full Website-Scale Navigation Links */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-7">
          {NAV_LINKS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : !item.href.includes("#") && pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-[15px] font-semibold transition-colors ${
                  isActive ? "text-[#16a34a]" : "text-[#3d5448] hover:text-[#16a34a]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right Gold 3D Coin, Daily Free Quota & Upgrade Button */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={openEcoModal}
            aria-label={`Green Coins balance: ${hydrated ? usage.greenCoins : 45} coins`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#f1faf3] border border-[#cbe5cf] pl-2 pr-3.5 py-1 text-sm font-bold text-[#1d352a] shadow-xs transition-all cursor-pointer pressable"
          >
            <GoldCoin3D size={24} />
            <span className="font-measure">{hydrated ? usage.greenCoins : 45}</span>
          </button>

          <button
            type="button"
            onClick={openUnlockModal}
            aria-label={
              usage.planTier !== "free"
                ? "Pro subscription active"
                : `${hydrated ? remainingChecks : 3} free checks left today`
            }
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#fff5eb] hover:bg-[#ffedd5] border border-[#fdba74] px-3.5 py-1.5 text-sm font-semibold text-[#c2410c] transition-colors cursor-pointer pressable"
          >
            <Zap className="size-3.5 text-[#f97316]" />
            <span className="font-measure">
              {usage.planTier !== "free" ? "PRO" : `${hydrated ? remainingChecks : 3}/3`}
            </span>
          </button>

          <Link
            href="/pricing"
            className="hidden md:inline-flex items-center gap-1.5 rounded-xl bg-[#16a34a] hover:bg-[#15803d] text-white text-sm font-bold px-4 py-2.5 shadow-sm transition-all pressable"
          >
            <Sparkles className="size-3.5" />
            <span>{usage.planTier !== "free" ? "My Plan" : "Upgrade"}</span>
          </Link>

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden rounded-xl"
          >
            {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#dce7d8] bg-[#f7faf5] px-5 py-4 space-y-2">
          {NAV_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className="block py-2.5 px-3 rounded-xl text-base font-semibold text-[#1d352a] hover:bg-white"
            >
              {item.label}
            </Link>
          ))}
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-[#eff5ec] text-[#3d5448] border-t border-[#d8e6d4]">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-[#d8e6d4]">
          <div className="md:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <PrepressLogo size={40} />
              <div>
                <div className="font-display text-xl font-extrabold text-[#1d352a] leading-none">
                  Prepress
                </div>
                <div className="text-xs text-[#16a34a] font-semibold mt-1">
                  Browser-Private Print Verification
                </div>
              </div>
            </Link>
            <p className="text-sm text-[#52685d] leading-relaxed max-w-sm">
              Millimeter-accurate PDF, Word (.docx), and Photo Lab preflight running 100% inside your browser memory. Built for students, photographers, and print shops.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#cde4cf] px-3.5 py-1.5 text-xs font-semibold text-[#15803d]">
              <Lock className="size-3.5" />
              <span>Zero server uploads · Confidential doc safe</span>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1d352a]">Workspace</h3>
            <ul className="space-y-2.5 text-sm text-[#52685d]">
              <li>
                <Link href="/studio" className="hover:text-[#16a34a] transition-colors">
                  Preflight Studio
                </Link>
              </li>
              <li>
                <Link href="/studio" className="hover:text-[#16a34a] transition-colors">
                  3D Bound Book View
                </Link>
              </li>
              <li>
                <Link href="/studio" className="hover:text-[#16a34a] transition-colors">
                  WebGL 3D Desk Scale
                </Link>
              </li>
              <li>
                <Link href="/studio" className="hover:text-[#16a34a] transition-colors">
                  Photo Lab 300 DPI
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1d352a]">Supported Standards</h3>
            <ul className="space-y-2.5 text-sm text-[#52685d]">
              <li>ISO 216 (A3, A4, A5, B5) & ANSI Letter/Legal</li>
              <li>Spiral, Soft-Bind, Hardbind & Booklet Spine</li>
              <li>HP, Canon, Epson, Brother & Custom Margins</li>
              <li>Fujifilm Frontier & Noritsu 300 DPI Lab Sizes</li>
            </ul>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1d352a]">Access & Billing</h3>
            <ul className="space-y-2.5 text-sm text-[#52685d]">
              <li>
                <Link
                  href="/pricing"
                  className="inline-flex items-center gap-1 font-semibold text-[#ea580c] hover:underline"
                >
                  <span>Upgrade Plans (Dodo Payments)</span>
                  <ArrowUpRight className="size-3.5" />
                </Link>
              </li>
              <li>
                <Link href="/#eco-coins" className="hover:text-[#16a34a] transition-colors">
                  Green Coins Eco Rewards
                </Link>
              </li>
              <li>3 Free Daily Runs + Sponsor Ad Unlock</li>
              <li>Print Shop Counter Multi-Profile Licensing</li>
            </ul>
          </div>
        </div>

        <div className="pt-7 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5d7367]">
          <span>Prepress Studio · All document processing runs locally on your device.</span>
          <span className="font-measure">ISO 216 · ANSI · 300 DPI · Vector PDF/X Safe</span>
        </div>
      </div>
    </footer>
  );
}
