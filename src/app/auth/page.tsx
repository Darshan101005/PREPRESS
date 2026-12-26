"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  Mail,
  Ruler,
  ScanLine,
  ShieldCheck,
  User,
} from "lucide-react";
import { usePrepress } from "@/context/prepress-context";
import { PrepressLogo } from "@/components/brand-assets";
import { Button } from "@/components/ui/button";
import { evaluatePasswordRules, normalizeDisplayName } from "@/lib/password-policy";
import { getBrowserTimeZone, getDeviceFingerprint } from "@/lib/device-fingerprint";

const ERROR_COPY: Record<string, string> = {
  google_not_configured:
    "Google Sign-In is not configured on this server yet.",
  google_state_invalid: "Google sign-in session expired. Please try again.",
  google_token_failed: "Could not complete Google authentication. Please try again.",
  google_profile_failed: "Could not read your Google profile. Please try again.",
  google_unverified_email: "Your Google account email must be verified to continue.",
  google_2fa_link_required:
    "This account has Two-Factor Authentication enabled. Sign in with your password and 2FA code, then link Google in Profile → Connected Logins.",
  account_blocked: "This account has been suspended by an administrator.",
  signups_paused: "New account registrations are temporarily paused by the administrator.",
  google_callback_error: "An unexpected error occurred during Google sign-in.",
};

interface FeatureSlide {
  id: string;
  badge: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  highlights: string[];
  visual: React.ReactNode;
}

const FEATURE_SLIDES: FeatureSlide[] = [
  {
    id: "blueprint",
    badge: "2D MILLIMETER BLUEPRINT",
    title: "Catch clipped footers and margins before you print",
    description:
      "Overlay real hardware non-printable roller strips and binding gutters onto every PDF and Word page at exact millimeter scale.",
    icon: <ScanLine className="size-4 text-[#16a34a]" />,
    highlights: [
      "Detects 12.7 mm HP Inkjet bottom roller clipping",
      "Highlights spiral, soft-bind, and hard-bind gutters",
      "Auto-Fixes margins with crisp vector PDF output",
    ],
    visual: (
      <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between text-xs font-measure text-[#52685d] mb-4">
          <span className="inline-flex items-center gap-2 font-bold text-[#1d352a]">
            <span className="size-2.5 rounded-full bg-[#16a34a]" />
            ISO A4 Portrait · 210 × 297 mm
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-bold">
            Safe 5.0 mm
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-6 flex justify-center">
            <div className="relative w-[176px] h-[244px] rounded-xl border-2 border-[#16a34a]/55 bg-[#fafdf9] shadow-sm overflow-hidden p-3.5 flex flex-col justify-between">
              <div className="absolute inset-y-0 left-0 w-7 bg-[#ea580c]/15 border-r border-dashed border-[#ea580c] flex items-center justify-center">
                <span className="font-measure text-[9px] font-bold text-[#9a3412] -rotate-90 whitespace-nowrap">
                  15 mm Spiral
                </span>
              </div>
              <div className="absolute inset-x-0 bottom-0 h-8 bg-[#ef4444]/12 border-t border-dashed border-[#ef4444] flex items-center justify-center">
                <span className="font-measure text-[9px] font-bold text-[#b91c1c]">
                  12.7 mm Roller Strip
                </span>
              </div>
              <div className="pl-6 space-y-2.5 pt-1">
                <div className="h-3 w-28 rounded-full bg-[#1d352a]/25" />
                <div className="h-2 w-full rounded-full bg-[#1d352a]/12" />
                <div className="h-2 w-11/12 rounded-full bg-[#1d352a]/12" />
                <div className="h-2 w-4/5 rounded-full bg-[#1d352a]/12" />
                <div className="pt-2 grid grid-cols-2 gap-2">
                  <div className="h-14 rounded-lg bg-[#ecfdf3] border border-[#bbf7d0]" />
                  <div className="h-14 rounded-lg bg-[#fff5eb] border border-[#fed7aa]" />
                </div>
                <div className="h-2 w-full rounded-full bg-[#1d352a]/10" />
                <div className="h-2 w-3/4 rounded-full bg-[#1d352a]/10" />
              </div>
              <div className="pl-6 pb-8 flex items-center justify-between text-[9px] font-measure text-[#15803d] font-bold">
                <span>Body safe</span>
                <span>p. 1</span>
              </div>
            </div>
          </div>
          <div className="sm:col-span-6 space-y-3">
            {[
              { label: "Paper Size", val: "ISO A4 (210 × 297 mm)", tone: "text-[#1d352a]" },
              { label: "Binding Gutter", val: "15.0 mm Spiral Clear", tone: "text-[#ea580c]" },
              { label: "Bottom Roller", val: "12.7 mm Safe Above", tone: "text-[#15803d]" },
              { label: "PDF Export", val: "100% Vector Sharp", tone: "text-[#15803d]" },
            ].map((row) => (
              <div
                key={row.label}
                className="rounded-xl bg-[#f7faf5] border border-[#e2ece0] px-3.5 py-2.5"
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                  {row.label}
                </div>
                <div className={`font-measure text-xs font-extrabold mt-0.5 ${row.tone}`}>
                  {row.val}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "book3d",
    badge: "3D BOUND BOOK & DESK SCALE",
    title: "Flip duplex spreads and verify real desk size",
    description:
      "Inspect odd and even page mirroring in an interactive 3D bound book, or place your sheet on a 3D desk next to everyday objects.",
    icon: <BookOpen className="size-4 text-[#ea580c]" />,
    highlights: [
      "Mirrored odd/even duplex gutter verification",
      "Real paper caliper GSM & spine thickness math",
      "3D desk comparison with 145 mm pen & ISO card",
    ],
    visual: (
      <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between text-xs font-measure text-[#52685d] mb-4">
          <span className="font-bold text-[#1d352a]">Duplex Facing Spread · 100 gsm</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412] font-bold">
            Spine 6.4 mm
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 bg-[#e6efe3] p-3 rounded-2xl h-[244px] relative">
          <div className="bg-white rounded-l-xl border border-[#d5e3d1] p-4 relative flex flex-col justify-between shadow-xs">
            <div className="absolute inset-y-0 right-0 w-5 bg-[#ea580c]/14 border-l border-dashed border-[#ea580c]" />
            <div className="space-y-2.5 pr-5">
              <div className="h-3 w-24 rounded-full bg-[#1d352a]/25" />
              <div className="h-2 w-full rounded-full bg-[#1d352a]/12" />
              <div className="h-2 w-5/6 rounded-full bg-[#1d352a]/12" />
              <div className="h-2 w-4/5 rounded-full bg-[#1d352a]/12" />
              <div className="h-20 rounded-lg bg-[#f7faf5] border border-[#dce7d8] mt-3" />
            </div>
            <span className="font-measure text-[11px] font-bold text-[#52685d]">Page 2 · Even (Right Gutter)</span>
          </div>
          <div className="bg-white rounded-r-xl border border-[#d5e3d1] p-4 relative flex flex-col justify-between shadow-xs">
            <div className="absolute inset-y-0 left-0 w-5 bg-[#ea580c]/14 border-r border-dashed border-[#ea580c]" />
            <div className="space-y-2.5 pl-5">
              <div className="h-3 w-28 rounded-full bg-[#1d352a]/25" />
              <div className="h-2 w-full rounded-full bg-[#1d352a]/12" />
              <div className="h-2 w-11/12 rounded-full bg-[#1d352a]/12" />
              <div className="h-2 w-3/4 rounded-full bg-[#1d352a]/12" />
              <div className="h-20 rounded-lg bg-[#ecfdf3] border border-[#bbf7d0] mt-3" />
            </div>
            <span className="font-measure text-[11px] font-bold text-[#52685d] text-right">
              Page 3 · Odd (Left Gutter)
            </span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "ruler",
    badge: "1:1 CREDIT-CARD CALIBRATED",
    title: "Measure exact printed size right on your display",
    description:
      "Match any standard debit or student ID card (85.6 × 54.0 mm) once to lock screen PPI and measure headings, photos, and charts in real mm.",
    icon: <Ruler className="size-4 text-[#16a34a]" />,
    highlights: [
      "±0.2 mm physical accuracy on any monitor or laptop",
      "Drag-to-measure caliper reads exact width & height",
      "Works in mm, cm, and inches with zero calibration drift",
    ],
    visual: (
      <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between text-xs font-measure text-[#52685d] mb-4">
          <span className="font-bold text-[#1d352a]">ISO ID-1 Screen Calibration</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-bold">
            3.78 px/mm Locked
          </span>
        </div>
        <div className="rounded-2xl bg-[#f7faf5] border border-[#dce7d8] h-[244px] relative overflow-hidden p-5 flex flex-col justify-between">
          <div className="absolute top-0 inset-x-0 h-7 bg-white border-b border-[#dce7d8] flex items-center justify-around px-8 font-measure text-[10px] text-[#64748b]">
            <span>0 cm</span>
            <span>4</span>
            <span>8</span>
            <span>12</span>
            <span>16</span>
            <span>20</span>
          </div>
          <div className="absolute left-0 inset-y-0 w-7 bg-white border-r border-[#dce7d8] flex flex-col items-center justify-around py-8 font-measure text-[10px] text-[#64748b]">
            <span>0</span>
            <span>5</span>
            <span>10</span>
            <span>15</span>
          </div>
          <div className="pl-7 pt-7 flex-1 flex flex-col items-center justify-center gap-4">
            <div className="w-[260px] h-[160px] rounded-2xl bg-white border-2 border-dashed border-[#16a34a] p-4 flex flex-col justify-between shadow-sm">
              <div className="flex items-center justify-between">
                <div className="w-9 h-7 rounded-md bg-[#fbbf24]/80 border border-[#d97706]/40" />
                <span className="font-measure text-[11px] font-bold text-[#15803d]">
                  ISO ID-1 Card
                </span>
              </div>
              <div className="text-center">
                <div className="font-measure text-lg font-extrabold text-[#1d352a]">
                  85.60 × 54.00 mm
                </div>
                <div className="text-[11px] text-[#52685d] mt-0.5">
                  True 1:1 physical print scale active
                </div>
              </div>
              <div className="flex justify-center">
                <span className="font-measure text-[10px] font-bold text-[#ea580c] bg-[#fff5eb] border border-[#fed7aa] px-3 py-0.5 rounded-full">
                  Drag caliper to measure any element
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: "tools",
    badge: "COMMERCIAL PRESS & PHOTO LAB",
    title: "8 pro prepress tools running 100% in your browser",
    description:
      "Convert RGB to CMYK, verify Total Ink Coverage (TAC), check 300 DPI photo crops, add bleed & crop marks, and impose booklets privately.",
    icon: <Layers className="size-4 text-[#ea580c]" />,
    highlights: [
      "Zero server uploads — confidential files stay on device",
      "RGB → CMYK, Pure K Black, Bleed & Booklet Imposer",
      "Packaging barcode check, Spine & Print Cost calculators",
    ],
    visual: (
      <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between text-xs font-measure text-[#52685d] mb-4">
          <span className="font-bold text-[#1d352a]">8 Browser-Local Production Tools</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-bold">
            0 bytes uploaded
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 h-[244px] content-center">
          {[
            { name: "RGB → CMYK Proofer", tag: "FOGRA39 · SWOP v2", accent: "text-[#ea580c]" },
            { name: "Ink & TAC Heatmap", tag: "240%–320% Limit", accent: "text-[#16a34a]" },
            { name: "Effective DPI Check", tag: "300 PPI Matrix", accent: "text-[#16a34a]" },
            { name: "Bleed & Crop Marks", tag: "TrimBox · BleedBox", accent: "text-[#ea580c]" },
            { name: "Packaging & Barcode", tag: "CutContour · EAN-13", accent: "text-[#ea580c]" },
            { name: "Spine & Cover PDF", tag: "Paperback · KDP", accent: "text-[#16a34a]" },
            { name: "Booklet Imposer", tag: "4-Page + Creep", accent: "text-[#16a34a]" },
            { name: "Pure K-Black PDF", tag: "1-Ch DeviceGray", accent: "text-[#ea580c]" },
          ].map((tool) => (
            <div
              key={tool.name}
              className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] px-3.5 py-2.5 flex flex-col justify-between"
            >
              <span className="text-xs font-extrabold text-[#1d352a] truncate">{tool.name}</span>
              <span className={`font-measure text-[10px] font-bold mt-1 ${tool.accent}`}>
                {tool.tag}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
  },
];

export default function AuthPage() {
  const router = useRouter();
  const { refreshServerUsage, showToast, siteSettings, settingsLoaded } = usePrepress();
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [step, setStep] = useState<"form" | "otp" | "2fa">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsHighlight, setTermsHighlight] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [twoFaIsAdmin, setTwoFaIsAdmin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [activeSlide, setActiveSlide] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [nextUrl, setNextUrl] = useState<string>("/studio");
  const termsCheckboxRef = useRef<HTMLInputElement | null>(null);

  const signupsAllowed = siteSettings.site.allowNewSignups;
  const anyBusy = busy || googleBusy;
  const pwEval = evaluatePasswordRules(password);
  const confirmMismatch =
    tab === "signup" && confirmPassword.length > 0 && confirmPassword !== password;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "signup") setTab("signup");
    else if (params.get("mode") === "login") setTab("login");
    const rawNext = (params.get("next") || "").trim();
    if (rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/api/")) {
      setNextUrl(rawNext);
    }
    if (params.get("step") === "2fa") {
      setTab("login");
      setTwoFaIsAdmin(false);
      setStep("2fa");
      setInfoMsg("Enter your 6-digit authenticator code to finish signing in with Google.");
    }
    const errKey = params.get("error");
    if (errKey) {
      setErrorMsg(ERROR_COPY[errKey] || "Authentication could not be completed.");
    }
  }, []);

  useEffect(() => {
    if (carouselPaused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % FEATURE_SLIDES.length);
    }, 7500);
    return () => clearInterval(timer);
  }, [carouselPaused]);

  const requireTermsAccepted = (providerLabel?: string): boolean => {
    if (acceptedTerms) return true;
    setTermsHighlight(true);
    setErrorMsg(
      providerLabel
        ? `Please accept the Terms & Conditions before continuing with ${providerLabel}.`
        : "Please accept the Terms & Conditions to continue."
    );
    termsCheckboxRef.current?.focus();
    setTimeout(() => setTermsHighlight(false), 1800);
    return false;
  };

  const handleGoogleContinue = () => {
    if (anyBusy) return;
    setErrorMsg(null);
    if (tab === "signup" && !requireTermsAccepted("Google")) return;
    setGoogleBusy(true);
    const target =
      nextUrl && nextUrl !== "/studio"
        ? `/api/auth/google?next=${encodeURIComponent(nextUrl)}`
        : "/api/auth/google";
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = target;
  };

  const handleSignupOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (anyBusy) return;
    setErrorMsg(null);
    setInfoMsg(null);

    if (tab === "signup") {
      if (!requireTermsAccepted()) return;
      const upperName = normalizeDisplayName(name);
      if (upperName.length < 2) {
        setErrorMsg("Please enter your full name.");
        return;
      }
      if (!pwEval.allMet) {
        setErrorMsg(pwEval.error || "Please meet all password requirements.");
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg("Passwords do not match. Please re-enter your password.");
        return;
      }
    }

    setBusy(true);
    try {
      const timezone = getBrowserTimeZone();
      const deviceHash = await getDeviceFingerprint();

      if (tab === "signup") {
        const cleanName = normalizeDisplayName(name);
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: cleanName, email, password, timezone }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Could not start registration.");
          return;
        }
        setStep("otp");
        setInfoMsg(`We sent a 6-digit verification code to ${data.email}.`);
      } else {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, timezone, deviceHash }),
        });
        const data = await res.json();
        if (!res.ok) {
          setErrorMsg(data.error || "Invalid email or password.");
          return;
        }
        if (data.requires2fa) {
          setTwoFaIsAdmin(Boolean(data.isAdmin));
          setStep("2fa");
          setInfoMsg("Enter the 6-digit code from your authenticator app.");
          return;
        }
        if (data.isAdmin) {
          showToast("Signed in to Prepress Admin Console.");
          router.push(data.redirectTo || "/admin");
          return;
        }
        await refreshServerUsage();
        showToast("Signed in to your Prepress workspace.");
        router.push(nextUrl);
      }
    } catch {
      setErrorMsg("Unable to reach the authentication server.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (anyBusy) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const timezone = getBrowserTimeZone();
      const deviceHash = await getDeviceFingerprint();
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: otpCode, timezone, deviceHash }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Verification failed.");
        return;
      }
      await refreshServerUsage();
      showToast("Email verified. Welcome to Prepress.");
      router.push(nextUrl);
    } catch {
      setErrorMsg("Unable to verify code right now.");
    } finally {
      setBusy(false);
    }
  };

  const handleVerify2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (anyBusy) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const timezone = getBrowserTimeZone();
      const deviceHash = await getDeviceFingerprint();
      const endpoint = twoFaIsAdmin ? "/api/admin/2fa" : "/api/auth/2fa";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify-login",
          code: totpCode,
          timezone,
          deviceHash,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Invalid authenticator code.");
        return;
      }
      if (twoFaIsAdmin) {
        showToast("Two-factor verified. Opening Admin Console.");
        router.push("/admin");
        return;
      }
      await refreshServerUsage();
      showToast("Two-factor check verified.");
      router.push(nextUrl);
    } catch {
      setErrorMsg("Could not verify 2FA code.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center bg-gradient-to-br from-[#fafdf9] via-[#f4f9f2] to-[#ebf4e9] text-[#1d352a] px-5 sm:px-8 py-6">
      <main className="w-full max-w-[1240px] mx-auto">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="w-full max-w-[440px] mx-auto lg:min-h-[590px] rounded-3xl bg-white/95 border border-[#dce7d8] p-6 sm:p-7 shadow-[0_18px_48px_-24px_rgba(29,53,42,0.14)] flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#edf3eb]">
                <Link href="/" className="inline-flex items-center gap-2 group">
                  <PrepressLogo size={32} />
                  <span className="font-display text-lg font-extrabold tracking-tight text-[#1d352a]">
                    Prepress
                  </span>
                </Link>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 rounded-full bg-[#f7faf5] hover:bg-[#ecfdf3] border border-[#dce7d8] px-3 py-1.5 text-xs font-semibold text-[#52685d] hover:text-[#1d352a] transition-colors"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Back</span>
                </Link>
              </div>

              <div className="flex-1 flex flex-col justify-center gap-3.5">
          {step === "form" && (
            <>
              <div className="grid grid-cols-2 rounded-full border border-[#e2e8f0] bg-[#f1f5f9] p-1">
                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => {
                    setTab("login");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`rounded-full py-1.5 text-sm font-semibold transition-all cursor-pointer ${
                    tab === "login"
                      ? "bg-white text-[#1d352a] shadow-xs"
                      : "text-[#52685d] hover:text-[#1d352a]"
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  disabled={anyBusy}
                  onClick={() => {
                    setTab("signup");
                    setErrorMsg(null);
                    setInfoMsg(null);
                  }}
                  className={`rounded-full py-1.5 text-sm font-semibold transition-all cursor-pointer ${
                    tab === "signup"
                      ? "bg-white text-[#1d352a] shadow-xs"
                      : "text-[#52685d] hover:text-[#1d352a]"
                  }`}
                >
                  Sign up
                </button>
              </div>

              <div className="space-y-1">
                <h1 className="font-display text-2xl sm:text-[1.7rem] font-extrabold tracking-[-0.025em] text-[#1d352a]">
                  {tab === "login" ? "Welcome back" : "Create your workspace"}
                </h1>
                {tab === "login" && (
                  <p className="text-xs sm:text-[13px] text-[#52685d] leading-relaxed">
                    Sign in to access your Green Coins, plan checks, and linked logins.
                  </p>
                )}
              </div>
            </>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] px-3.5 py-2.5 text-xs text-[#991b1b] flex items-start gap-2">
              <AlertTriangle className="size-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] px-3.5 py-2.5 text-xs text-[#166534] flex items-start gap-2">
              <ShieldCheck className="size-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {step === "otp" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-1">
                <h1 className="font-display text-2xl font-extrabold text-[#1d352a]">
                  Verify your email
                </h1>
                <p className="text-xs text-[#52685d]">
                  Enter the 6-digit verification code sent to <strong>{email}</strong>.
                </p>
              </div>
              <input
                id="auth-otp"
                name="otp"
                inputMode="numeric"
                maxLength={6}
                required
                disabled={anyBusy}
                placeholder="000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full h-12 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-4 text-center font-measure text-2xl font-bold tracking-[0.35em] text-[#1d352a] outline-none focus:border-[#ea580c]"
              />
              <Button
                type="submit"
                disabled={anyBusy || otpCode.length !== 6}
                className="w-full h-10 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                <span>{busy ? "Verifying..." : "Verify & Create Account"}</span>
              </Button>
              <button
                type="button"
                disabled={anyBusy}
                onClick={() => {
                  setStep("form");
                  setOtpCode("");
                }}
                className="w-full text-center text-xs font-semibold text-[#52685d] hover:text-[#1d352a] cursor-pointer"
              >
                Use a different email address
              </button>
            </form>
          )}

          {step === "2fa" && (
            <form onSubmit={handleVerify2fa} className="space-y-4">
              <div className="space-y-1">
                <h1 className="font-display text-2xl font-extrabold text-[#1d352a] flex items-center gap-2">
                  <KeyRound className="size-5 text-[#ea580c]" />
                  <span>Two-Factor Verification</span>
                </h1>
                <p className="text-xs text-[#52685d]">
                  Open your authenticator app and enter the current 6-digit code.
                </p>
              </div>
              <input
                id="auth-totp"
                name="totp"
                inputMode="numeric"
                maxLength={6}
                required
                disabled={anyBusy}
                placeholder="000000"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full h-12 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-4 text-center font-measure text-2xl font-bold tracking-[0.35em] text-[#1d352a] outline-none focus:border-[#ea580c]"
              />
              <Button
                type="submit"
                disabled={anyBusy || totpCode.length !== 6}
                className="w-full h-10 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold gap-2"
              >
                {busy && <Loader2 className="size-4 animate-spin" />}
                <span>{busy ? "Verifying..." : "Confirm Code & Sign In"}</span>
              </Button>
              <button
                type="button"
                disabled={anyBusy}
                onClick={() => {
                  setStep("form");
                  setTotpCode("");
                }}
                className="w-full text-center text-xs font-semibold text-[#52685d] hover:text-[#1d352a] cursor-pointer"
              >
                Back to password sign-in
              </button>
            </form>
          )}

          {step === "form" && (
            <>
              <form onSubmit={handleSignupOrLogin} className="flex flex-col gap-3">
                {tab === "signup" && (
                  <div className="space-y-1">
                    <label htmlFor="auth-name" className="text-xs font-semibold text-[#334155] block">
                      Full name
                    </label>
                    <div className="relative">
                      <User className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-name"
                        name="name"
                        type="text"
                        autoComplete="name"
                        required
                        disabled={anyBusy}
                        placeholder="Your Name"
                        value={name}
                        onChange={(e) => setName(e.target.value.toUpperCase())}
                        className="w-full h-10 rounded-full border border-[#e2e8f0] bg-white pl-10 pr-4 text-sm uppercase placeholder:normal-case placeholder:text-[#94a3b8] text-[#1d352a] outline-none transition-colors focus:border-[#ea580c]"
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label htmlFor="auth-email" className="text-xs font-semibold text-[#334155] block">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={anyBusy}
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-10 rounded-full border border-[#e2e8f0] bg-white pl-10 pr-4 text-sm text-[#1d352a] outline-none transition-colors focus:border-[#ea580c]"
                    />
                  </div>
                </div>

                <div className={tab === "signup" ? "grid grid-cols-1 sm:grid-cols-2 gap-2.5" : "space-y-1"}>
                  <div className="space-y-1">
                    <label htmlFor="auth-pass" className="text-xs font-semibold text-[#334155] block">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="auth-pass"
                        name="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete={tab === "login" ? "current-password" : "new-password"}
                        required
                        minLength={8}
                        disabled={anyBusy}
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full h-10 rounded-full border border-[#e2e8f0] bg-white pl-9 pr-9 text-sm text-[#1d352a] outline-none transition-colors focus:border-[#ea580c]"
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#1d352a] cursor-pointer p-1"
                      >
                        {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                      </button>
                    </div>
                  </div>

                  {tab === "signup" && (
                    <div className="space-y-1">
                      <label
                        htmlFor="auth-confirm-pass"
                        className="text-xs font-semibold text-[#334155] block"
                      >
                        Re-enter password
                      </label>
                      <div className="relative">
                        <Lock className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="auth-confirm-pass"
                          name="confirmPassword"
                          type="password"
                          autoComplete="new-password"
                          required
                          minLength={8}
                          disabled={anyBusy}
                          placeholder="Confirm"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className={`w-full h-10 rounded-full border bg-white pl-9 pr-3.5 text-sm text-[#1d352a] outline-none transition-colors ${
                            confirmMismatch
                              ? "border-[#ef4444] focus:border-[#ef4444]"
                              : "border-[#e2e8f0] focus:border-[#ea580c]"
                          }`}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {confirmMismatch && (
                  <p className="text-[11px] font-semibold text-[#dc2626] -mt-1.5 pl-1">
                    Passwords do not match
                  </p>
                )}

                {tab === "signup" && password.length > 0 && !pwEval.allMet && (
                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    {pwEval.rules.map((rule) => (
                      <div
                        key={rule.id}
                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold transition-colors ${
                          rule.met ? "text-[#16a34a]" : "text-[#94a3b8]"
                        }`}
                      >
                        <span
                          className={`size-3.5 rounded-full flex items-center justify-center border transition-colors ${
                            rule.met
                              ? "bg-[#16a34a] border-[#16a34a] text-white"
                              : "border-[#cbd5e1] bg-[#f8fafc]"
                          }`}
                        >
                          {rule.met && <Check className="size-2.5 stroke-[3]" />}
                        </span>
                        <span>{rule.label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {tab === "signup" && !signupsAllowed && settingsLoaded && (
                  <div className="rounded-xl bg-[#fff5eb] border border-[#fdba74] px-3 py-2 text-xs text-[#9a3412] flex items-start gap-2">
                    <AlertTriangle className="size-4 shrink-0 mt-0.5" />
                    <span>New registrations are temporarily paused. Existing users can log in.</span>
                  </div>
                )}

                {tab === "signup" && (
                  <label
                    htmlFor="auth-terms"
                    className={`flex items-start gap-2.5 rounded-xl px-2.5 py-2 text-xs text-[#475569] cursor-pointer transition-all select-none ${
                      termsHighlight
                        ? "bg-[#fff5eb] ring-2 ring-[#ea580c] text-[#9a3412]"
                        : "hover:bg-[#f8fafc]"
                    }`}
                  >
                    <input
                      ref={termsCheckboxRef}
                      id="auth-terms"
                      type="checkbox"
                      checked={acceptedTerms}
                      disabled={anyBusy}
                      onChange={(e) => {
                        setAcceptedTerms(e.target.checked);
                        if (e.target.checked) {
                          setTermsHighlight(false);
                          setErrorMsg((prev) =>
                            prev && prev.toLowerCase().includes("terms") ? null : prev
                          );
                        }
                      }}
                      className="mt-0.5 size-4 rounded border-[#cbd5e1] accent-[#ea580c] cursor-pointer shrink-0"
                    />
                    <span className="leading-snug">
                      I agree to the{" "}
                      <Link
                        href="/terms"
                        target="_blank"
                        className="font-semibold text-[#1d352a] underline hover:text-[#ea580c]"
                      >
                        Terms &amp; Conditions
                      </Link>{" "}
                      and{" "}
                      <Link
                        href="/privacy"
                        target="_blank"
                        className="font-semibold text-[#1d352a] underline hover:text-[#ea580c]"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>
                )}

                <Button
                  type="submit"
                  disabled={anyBusy || (tab === "signup" && settingsLoaded && !signupsAllowed)}
                  className="w-full h-10 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-semibold shadow-sm pressable gap-2"
                >
                  {busy ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>{tab === "login" ? "Signing in..." : "Sending code..."}</span>
                    </>
                  ) : tab === "login" ? (
                    <span>Log in to Prepress</span>
                  ) : !signupsAllowed && settingsLoaded ? (
                    <span>Registrations Paused</span>
                  ) : (
                    <>
                      <span>Continue</span>
                      <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </form>

              <div className="relative flex items-center justify-center my-0.5">
                <span className="w-full border-t border-[#e2e8f0]" />
                <span className="bg-white px-3 text-xs text-[#64748b] absolute">or</span>
              </div>

              <button
                type="button"
                disabled={anyBusy}
                onClick={handleGoogleContinue}
                className="inline-flex items-center justify-center w-full h-10 rounded-full border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] disabled:opacity-60 text-[#1d352a] text-sm font-semibold gap-2.5 pressable transition-colors cursor-pointer"
              >
                {googleBusy ? (
                  <>
                    <Loader2 className="size-4 animate-spin text-[#ea580c]" />
                    <span>Connecting to Google...</span>
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                      />
                    </svg>
                    <span>Continue with Google</span>
                  </>
                )}
              </button>
            </>
          )}
              </div>
            </div>
          </div>

          <div
            onMouseEnter={() => setCarouselPaused(true)}
            onMouseLeave={() => setCarouselPaused(false)}
            className="lg:col-span-7 flex flex-col items-center justify-center"
          >
            <div className="w-full max-w-[620px] space-y-4 relative z-10">
              <div className="grid grid-cols-1 grid-rows-1">
                {FEATURE_SLIDES.map((item, idx) => {
                  const isActive = idx === activeSlide;
                  return (
                    <div
                      key={item.id}
                      aria-hidden={!isActive}
                      className={`col-start-1 row-start-1 space-y-3.5 transition-all duration-700 ease-out will-change-transform ${
                        isActive
                          ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
                          : "opacity-0 translate-y-2 scale-[0.985] pointer-events-none select-none"
                      }`}
                    >
                      <div className="inline-flex items-center gap-2 rounded-full bg-white border border-[#dce7d8] px-3.5 py-1.5 shadow-2xs">
                        {item.icon}
                        <span className="font-measure text-[11px] font-bold uppercase tracking-wider text-[#1d352a]">
                          {item.badge}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <h2 className="font-display text-2xl sm:text-[1.8rem] font-extrabold tracking-[-0.025em] leading-[1.15] text-[#1d352a]">
                          {item.title}
                        </h2>
                        <p className="text-sm text-[#52685d] leading-relaxed">{item.description}</p>
                      </div>

                      {item.visual}

                      <ul className="space-y-1.5">
                        {item.highlights.map((point) => (
                          <li key={point} className="flex items-center gap-2.5 text-sm text-[#334155]">
                            <span className="size-5 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#16a34a] flex items-center justify-center shrink-0">
                              <Check className="size-3 stroke-[2.5]" />
                            </span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-center gap-2 pt-0.5" role="tablist" aria-label="Feature slides">
                {FEATURE_SLIDES.map((item, idx) => {
                  const active = idx === activeSlide;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-label={`Show ${item.badge}`}
                      onClick={() => setActiveSlide(idx)}
                      className={`h-2 rounded-full transition-all duration-500 cursor-pointer ${
                        active
                          ? "w-8 bg-[#ea580c]"
                          : "w-2 bg-[#cbd5e1] hover:bg-[#94a3b8]"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
