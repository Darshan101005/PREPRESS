"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Check,
  ChevronDown,
  Coins,
  Cookie,
  Copy,
  Loader2,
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
import { Shimmer } from "@/components/ui/shimmer";
import { CountryFlag } from "@/components/ui/country-flag";

interface VisitorNetworkInfo {
  ip: string | null;
  ipVersion: "IPv4" | "IPv6" | null;
  country: string | null;
  countryCode: string | null;
  city: string | null;
}

let cachedNetworkInfo: VisitorNetworkInfo | null = null;
let inflightNetworkReq: Promise<VisitorNetworkInfo> | null = null;

function fetchVisitorNetwork(): Promise<VisitorNetworkInfo> {
  if (
    typeof navigator !== "undefined" &&
    /Googlebot|Google-InspectionTool|AdsBot-Google|bingbot|Applebot|DuckDuckBot|Slurp|YandexBot/i.test(
      navigator.userAgent || ""
    )
  ) {
    return Promise.resolve({
      ip: null,
      ipVersion: null,
      country: null,
      countryCode: null,
      city: null,
    });
  }
  if (cachedNetworkInfo) return Promise.resolve(cachedNetworkInfo);
  if (!inflightNetworkReq) {
    inflightNetworkReq = fetch("/api/network/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data) => {
        let ip: string | null = data?.ip || null;
        let ipVersion: "IPv4" | "IPv6" | null = data?.ipVersion || null;

        if (!ip || ipVersion === "IPv6") {
          try {
            const v4Res = await fetch("https://api4.ipify.org?format=json", {
              signal: AbortSignal.timeout(2500),
            });
            if (v4Res.ok) {
              const v4Data = (await v4Res.json()) as { ip?: string };
              if (v4Data.ip && /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v4Data.ip)) {
                ip = v4Data.ip;
                ipVersion = "IPv4";
              }
            }
          } catch {}
        }

        const info: VisitorNetworkInfo = {
          ip,
          ipVersion,
          country: data?.country || null,
          countryCode: data?.countryCode || null,
          city: data?.city || null,
        };
        cachedNetworkInfo = info;
        return info;
      })
      .catch(() => ({
        ip: null,
        ipVersion: null,
        country: null,
        countryCode: null,
        city: null,
      }));
  }
  return inflightNetworkReq;
}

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
    siteSettings,
    remainingChecks,
    openUnlockModal,
    signOutAccount,
  } = usePrepress();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const [signingOutMenu, setSigningOutMenu] = React.useState(false);
  const userMenuRef = React.useRef<HTMLDivElement | null>(null);
  const [homeSection, setHomeSection] = React.useState<"overview" | "how-it-works">("overview");

  React.useEffect(() => {
    if (!userMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setUserMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [userMenuOpen]);

  const upperUserName = (usage.userName || usage.userEmail?.split("@")[0] || "").toUpperCase();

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
      {siteSettings.site.announcementEnabled && siteSettings.site.announcementText.trim() && (
        <div className="bg-[#16a34a] text-white text-center text-xs font-semibold px-4 py-1.5">
          {siteSettings.site.announcementText}
        </div>
      )}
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
          {!hydrated ? (
            <>
              <Shimmer className="h-9 w-16 rounded-full" />
              <Shimmer className="hidden sm:inline-block h-8 w-20 rounded-full" />
            </>
          ) : (
            <>
              <Link
                href="/coins"
                aria-label={`Green Coins balance: ${usage.greenCoins} coins`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#f1faf3] border border-[#cbe5cf] pl-2 pr-3 py-1 text-sm font-bold text-[#1d352a] shadow-xs transition-all pressable"
              >
                <GoldCoin3D size={22} />
                <span className="font-measure">{usage.greenCoins}</span>
              </Link>

              <button
                type="button"
                onClick={openUnlockModal}
                aria-label={`${remainingChecks} checks remaining`}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#fff5eb] hover:bg-[#ffedd5] border border-[#fdba74] px-3 py-1.5 text-xs font-bold text-[#9a3412] transition-colors cursor-pointer pressable"
              >
                <Zap className="size-3.5 text-[#ea580c]" />
                <span className="font-measure">{remainingChecks} left</span>
              </button>
            </>
          )}

          {hydrated && usage.userEmail ? (
            <div ref={userMenuRef} className="relative hidden md:block">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={userMenuOpen}
                onClick={() => setUserMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#f1faf3] border border-[#cbe5cf] pl-2.5 pr-3 py-1.5 text-xs font-bold text-[#1d352a] shadow-2xs transition-colors cursor-pointer"
              >
                <User className="size-3.5 text-[#16a34a] shrink-0" />
                <span className="max-w-[130px] truncate">{upperUserName}</span>
                <ChevronDown
                  className={`size-3.5 text-[#52685d] transition-transform duration-150 ${
                    userMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-[#dce7d8] shadow-lg p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100"
                >
                  <div className="px-3 py-2 border-b border-[#edf3eb] mb-1">
                    <div className="text-xs font-extrabold text-[#1d352a] truncate">
                      {upperUserName}
                    </div>
                    <div className="text-[11px] text-[#52685d] truncate">{usage.userEmail}</div>
                  </div>
                  <Link
                    href="/profile"
                    role="menuitem"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#1d352a] hover:bg-[#f7faf5] hover:text-[#16a34a] transition-colors"
                  >
                    <User className="size-3.5 text-[#16a34a]" />
                    <span>Profile &amp; Security</span>
                  </Link>
                  <Link
                    href="/coins"
                    role="menuitem"
                    onClick={() => setUserMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#1d352a] hover:bg-[#f7faf5] hover:text-[#16a34a] transition-colors"
                  >
                    <Coins className="size-3.5 text-[#ea580c]" />
                    <span>Green Coins ({usage.greenCoins})</span>
                  </Link>
                  <div className="my-1 border-t border-[#edf3eb]" />
                  <button
                    type="button"
                    role="menuitem"
                    disabled={signingOutMenu}
                    onClick={async () => {
                      setSigningOutMenu(true);
                      try {
                        await signOutAccount();
                        setUserMenuOpen(false);
                      } finally {
                        setSigningOutMenu(false);
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {signingOutMenu ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <LogOut className="size-3.5" />
                    )}
                    <span>{signingOutMenu ? "Signing out..." : "Log out"}</span>
                  </button>
                </div>
              )}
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
            {hydrated && usage.userEmail ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 text-sm font-bold text-[#1d352a]"
                >
                  Profile & Security
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void signOutAccount();
                  }}
                  className="flex-1 text-center py-2.5 rounded-full bg-[#f1f5f9] text-[#1d352a] text-sm font-bold"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/auth"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 text-sm font-bold text-[#1d352a]"
                >
                  Log in
                </Link>
                <Link
                  href="/auth?mode=signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 text-center py-2.5 rounded-full bg-[#ea580c] text-white text-sm font-bold"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

const AI_DISCOVERY_PROMPT =
  "Read https://tryprepress.xyz and https://tryprepress.xyz/llms.txt and summarize Prepress: its 100% browser-private (zero file upload) PDF, Word (.docx), and Photo Lab preflight studio, 3D bound book and 1:1 credit-card ruler, all 8 commercial prepress tools (RGB to CMYK, Ink TAC, Effective DPI, Bleed & Crop Marks, Packaging & EAN-13 Barcode, Book Spine, Booklet Imposer, Pure K-Black), pricing plans, and who should use it.";

export function SiteFooter() {
  const { openCookieModal, showToast } = usePrepress();
  const [subEmail, setSubEmail] = React.useState("");
  const [subscribed, setSubscribed] = React.useState(false);
  const [copiedPrompt, setCopiedPrompt] = React.useState(false);
  const [netInfo, setNetInfo] = React.useState<VisitorNetworkInfo | null>(cachedNetworkInfo);
  const [netLoaded, setNetLoaded] = React.useState(Boolean(cachedNetworkInfo));

  const encodedAiPrompt = encodeURIComponent(AI_DISCOVERY_PROMPT);

  const aiAgents = [
    {
      name: "ChatGPT",
      src: "/assets/ai/chatgpt.svg",
      href: `https://chatgpt.com/?q=${encodedAiPrompt}`,
      copyFallback: false,
    },
    {
      name: "Claude",
      src: "/assets/ai/claude.svg",
      href: `https://claude.ai/new?q=${encodedAiPrompt}`,
      copyFallback: false,
    },
    {
      name: "Gemini",
      src: "/assets/ai/gemini.svg",
      href: `https://gemini.google.com/app?q=${encodedAiPrompt}`,
      copyFallback: true,
    },
    {
      name: "Grok",
      src: "/assets/ai/grok.svg",
      href: `https://grok.com/?q=${encodedAiPrompt}`,
      copyFallback: true,
    },
  ];

  const handleCopyAiPrompt = () => {
    void navigator.clipboard?.writeText(AI_DISCOVERY_PROMPT);
    setCopiedPrompt(true);
    showToast("Prepress AI summary prompt copied to clipboard.");
    setTimeout(() => setCopiedPrompt(false), 1800);
  };

  React.useEffect(() => {
    if (cachedNetworkInfo) {
      setNetInfo(cachedNetworkInfo);
      setNetLoaded(true);
      return;
    }
    let active = true;
    void fetchVisitorNetwork().then((info) => {
      if (!active) return;
      setNetInfo(info);
      setNetLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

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

            <div className="pt-2 space-y-2.5">
              <div className="flex items-center justify-between gap-2 max-w-md">
                <span className="font-display text-xs font-bold text-[#1d352a]">
                  Ask AI to summarize Prepress
                </span>
                <button
                  type="button"
                  onClick={handleCopyAiPrompt}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#52685d] hover:text-[#16a34a] transition-colors cursor-pointer"
                >
                  {copiedPrompt ? (
                    <>
                      <Check className="size-3 text-[#16a34a]" />
                      <span className="text-[#15803d]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="size-3" />
                      <span>Copy prompt</span>
                    </>
                  )}
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {aiAgents.map((agent) => (
                  <a
                    key={agent.name}
                    href={agent.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (agent.copyFallback) {
                        void navigator.clipboard?.writeText(AI_DISCOVERY_PROMPT);
                        showToast(
                          `Prompt copied for ${agent.name} — paste if not auto-filled.`
                        );
                      }
                    }}
                    title={`Summarize Prepress in ${agent.name}`}
                    aria-label={`Summarize Prepress in ${agent.name}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#f7faf5] border border-[#d6e4d3] hover:border-[#16a34a] px-2.5 py-1.5 text-[11px] font-semibold text-[#1d352a] shadow-2xs transition-all hover:-translate-y-0.5"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={agent.src}
                      alt={agent.name}
                      width={15}
                      height={15}
                      className="size-[15px] object-contain shrink-0"
                    />
                    <span>{agent.name}</span>
                  </a>
                ))}
              </div>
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
                <Link href="/refund-policy" className="hover:text-[#16a34a] transition-colors">
                  Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#16a34a] transition-colors">
                  FAQs
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#16a34a] transition-colors">
                  Contact Us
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

        <div className="pt-6 flex flex-col md:flex-row items-center justify-between gap-3 text-xs text-[#5d7367]">
          <span>Prepress Studio. All document inspection runs locally on your device.</span>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {!netLoaded ? (
              <Shimmer className="h-7 w-40 rounded-full" />
            ) : netInfo?.ip ? (
              <div
                title={`Your detected ${netInfo.ipVersion || "IP"} address (${[netInfo.city, netInfo.country].filter(Boolean).join(", ") || "Unknown location"})`}
                className="inline-flex items-center gap-2 rounded-full bg-white border border-[#d6e4d3] px-3 py-1 text-[11px] font-semibold text-[#1d352a] shadow-2xs"
              >
                <CountryFlag
                  code={netInfo.countryCode}
                  name={netInfo.country}
                  className="w-4 h-3 rounded-[2px] shrink-0"
                />
                <span className="font-measure text-[#52685d] text-[10px] font-bold">
                  {netInfo.ipVersion || "IP"}
                </span>
                <span className="font-measure font-bold text-[#1d352a]">{netInfo.ip}</span>
                {netInfo.country && (
                  <span className="text-[#52685d] hidden sm:inline">· {netInfo.country}</span>
                )}
              </div>
            ) : null}
            <Link href="/privacy" className="hover:text-[#1d352a]">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-[#1d352a]">
              Terms
            </Link>
            <Link href="/refund-policy" className="hover:text-[#1d352a]">
              Refunds
            </Link>
            <Link href="/faq" className="hover:text-[#1d352a]">
              FAQs
            </Link>
            <Link href="/contact" className="hover:text-[#1d352a]">
              Contact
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
