"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  Cookie,
  Lock,
  LogOut,
  Mail,
  Menu,
  ShieldCheck,
  User,
  X,
  Zap,
} from "lucide-react";
import { usePrepress } from "@/context/prepress-context";
import { GoldCoin3D, PrepressLogo } from "./brand-assets";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "/", label: "Overview" },
  { href: "/studio", label: "Studio" },
  { href: "/tools", label: "Tools" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQs" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const {
    usage,
    hydrated,
    remainingChecks,
    openEcoModal,
    openUnlockModal,
    signOutDemo,
  } = usePrepress();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [homeSection, setHomeSection] = React.useState<"overview" | "how-it-works">("overview");

  React.useEffect(() => {
    if (pathname !== "/") {
      setHomeSection("overview");
      return;
    }

    const syncFromHashAndScroll = () => {
      const target = document.getElementById("how-it-works");
      if (!target) {
        setHomeSection(window.location.hash === "#how-it-works" ? "how-it-works" : "overview");
        return;
      }
      const rect = target.getBoundingClientRect();
      const inView = rect.top <= 160 && rect.bottom >= 140;
      if (inView) {
        setHomeSection("how-it-works");
      } else if (window.scrollY < 160 && window.location.hash !== "#how-it-works") {
        setHomeSection("overview");
      } else if (rect.top > 160) {
        setHomeSection("overview");
      } else if (rect.bottom < 140) {
        setHomeSection("overview");
      }
    };

    syncFromHashAndScroll();
    window.addEventListener("scroll", syncFromHashAndScroll, { passive: true });
    window.addEventListener("hashchange", syncFromHashAndScroll);
    return () => {
      window.removeEventListener("scroll", syncFromHashAndScroll);
      window.removeEventListener("hashchange", syncFromHashAndScroll);
    };
  }, [pathname]);

  return (
    <header className="sticky top-0 z-40 glass-bar">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between gap-4">
        <Link href="/" onClick={() => setHomeSection("overview")} className="flex items-center gap-2.5 group shrink-0">
          <div className="transition-transform duration-200 group-hover:scale-105">
            <PrepressLogo size={48} />
          </div>
          <div>
            <span className="font-display text-[1.35rem] font-extrabold tracking-[-0.03em] text-[#1d352a] block leading-none">
              Prepress
            </span>
            <span className="text-[11px] font-medium text-[#52685d] block mt-1 leading-none">
              Browser-Private Print Proof
            </span>
          </div>
        </Link>

        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-8">
          {NAV_LINKS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/" && homeSection === "overview"
                : item.href === "/#how-it-works"
                  ? pathname === "/" && homeSection === "how-it-works"
                  : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (item.href === "/#how-it-works") setHomeSection("how-it-works");
                  else if (item.href === "/") setHomeSection("overview");
                }}
                className={
                  isActive
                    ? "relative text-[15px] font-semibold text-[#16a34a]"
                    : "text-[15px] font-semibold text-[#3d5448] hover:text-[#16a34a] transition-colors"
                }
              >
                {item.label}
                {isActive && (
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-[2.5px] bg-[#16a34a] rounded-full" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onClick={openEcoModal}
            aria-label={`Green Coins balance: ${hydrated ? usage.greenCoins : 15} coins`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#f1faf3] border border-[#cbe5cf] pl-2 pr-3 py-1 text-sm font-bold text-[#1d352a] shadow-xs transition-all cursor-pointer pressable"
          >
            <GoldCoin3D size={22} />
            <span className="font-measure">{hydrated ? usage.greenCoins : 15}</span>
          </button>

          <button
            type="button"
            onClick={openUnlockModal}
            aria-label={
              usage.planTier !== "free"
                ? "Pro subscription active"
                : `${hydrated ? remainingChecks : 3} free checks left today`
            }
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#fff5eb] hover:bg-[#ffedd5] border border-[#fdba74] px-3 py-1.5 text-xs font-bold text-[#9a3412] transition-colors cursor-pointer pressable"
          >
            <Zap className="size-3.5 text-[#ea580c]" />
            <span className="font-measure">
              {usage.planTier !== "free" ? "PRO" : `${hydrated ? remainingChecks : 3}/3`}
            </span>
          </button>

          {hydrated && usage.userEmail ? (
            <div className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-[#f1f5f9] border border-[#e2e8f0] pl-2.5 pr-1.5 py-1 text-xs font-semibold text-[#1d352a]">
              <User className="size-3.5 text-[#16a34a]" />
              <span className="max-w-[110px] truncate">{usage.userEmail.split("@")[0]}</span>
              <button
                type="button"
                onClick={signOutDemo}
                aria-label="Sign out"
                title="Sign out"
                className="size-6 rounded-full hover:bg-white flex items-center justify-center text-[#52685d] hover:text-[#9a3412] transition-colors cursor-pointer"
              >
                <LogOut className="size-3" />
              </button>
            </div>
          ) : (
            <>
              <Link
                href="/auth"
                className="hidden md:inline-flex items-center px-2.5 py-2 text-sm font-bold text-[#3d5448] hover:text-[#1d352a] transition-colors"
              >
                Log in
              </Link>

              <Link
                href="/auth?mode=signup"
                className="hidden sm:inline-flex items-center justify-center rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-bold px-5 py-2 shadow-sm transition-all pressable"
              >
                Sign up
              </Link>
            </>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="lg:hidden rounded-full"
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
          <div className="pt-2 border-t border-[#dce7d8] flex items-center gap-2">
            <Link
              href="/auth"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 text-center py-2.5 text-sm font-bold text-[#1d352a]"
            >
              {hydrated && usage.userEmail ? "Account" : "Log in"}
            </Link>
            <Link
              href="/auth?mode=signup"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 text-center py-2.5 rounded-full bg-[#ea580c] text-white text-sm font-bold"
            >
              Sign up
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { openCookieModal, showToast } = usePrepress();
  const [subEmail, setSubEmail] = React.useState("");
  const [subscribed, setSubscribed] = React.useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail.trim()) return;
    setSubscribed(true);
    setSubEmail("");
    showToast("Subscribed to Prepress product updates.");
  };

  return (
    <footer className="bg-[#eff5ec] text-[#3d5448] border-t border-[#d8e6d4]">
      <div className="max-w-[1360px] mx-auto px-5 sm:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-9 border-b border-[#d8e6d4]">
          <div className="md:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5">
              <PrepressLogo size={44} />
              <div>
                <div className="font-display text-lg font-extrabold text-[#1d352a] leading-none">
                  Prepress
                </div>
                <div className="text-xs text-[#16a34a] font-semibold mt-1">
                  Browser-Private Print Verification
                </div>
              </div>
            </Link>
            <p className="text-sm text-[#52685d] leading-relaxed max-w-md">
              Inspect PDF margins, Word (.docx) binding clearances, and 300 DPI Photo Lab crops entirely inside your browser memory before paying for a single print.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#cde4cf] px-3 py-1 text-xs font-semibold text-[#15803d]">
                <Lock className="size-3.5" />
                Zero server uploads
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#dce7d8] px-3 py-1 text-xs font-semibold text-[#3d5448]">
                <ShieldCheck className="size-3.5 text-[#16a34a]" />
                Confidential doc safe
              </span>
            </div>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1d352a]">Product</h3>
            <ul className="space-y-2.5 text-sm text-[#52685d]">
              <li>
                <Link href="/studio" className="hover:text-[#16a34a] transition-colors">
                  Preflight Studio
                </Link>
              </li>
              <li>
                <Link href="/tools" className="hover:text-[#16a34a] transition-colors">
                  Prepress Tools
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-[#16a34a] transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-[#16a34a] transition-colors">
                  Pricing & Plans
                </Link>
              </li>
              <li>
                <Link href="/auth" className="hover:text-[#16a34a] transition-colors">
                  Log in / Sign up
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1d352a]">Legal & Support</h3>
            <ul className="space-y-2.5 text-sm text-[#52685d]">
              <li>
                <Link href="/privacy" className="hover:text-[#16a34a] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#16a34a] transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#16a34a] transition-colors">
                  FAQs
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openCookieModal}
                  className="inline-flex items-center gap-1.5 text-sm text-[#9a3412] font-semibold hover:text-[#ea580c] transition-colors cursor-pointer"
                >
                  <Cookie className="size-3.5" />
                  <span>Cookie Preferences</span>
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#1d352a]">
              Subscribe for updates
            </h3>
            <p className="text-xs text-[#52685d] leading-relaxed">
              Get new printer profiles, binding presets, and print-proofing tips straight to your inbox.
            </p>
            {subscribed ? (
              <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#bbf7d0] px-4 py-2.5 text-xs font-bold text-[#15803d]">
                <Check className="size-4 text-[#16a34a]" />
                <span>You&apos;re subscribed!</span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Mail
                    aria-hidden="true"
                    className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  />
                  <input
                    id="footer-newsletter-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    placeholder="Enter your email"
                    aria-label="Email address for newsletter"
                    className="w-full h-10 pl-10 pr-3 rounded-full bg-white border border-[#cbd5e1] text-xs text-[#1d352a] placeholder:text-[#94a3b8] focus:outline-none focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/20"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer shrink-0 pressable"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5d7367]">
          <span>Prepress Studio. All document inspection runs locally on your device.</span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-[#1d352a]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#1d352a]">
              Terms
            </Link>
            <Link href="/faq" className="hover:text-[#1d352a]">
              FAQs
            </Link>
            <button
              type="button"
              onClick={openCookieModal}
              className="hover:text-[#1d352a] cursor-pointer"
            >
              Cookies
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
