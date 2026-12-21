"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Camera, Check, Lock, Mail } from "lucide-react";
import { usePrepress } from "@/context/prepress-context";
import { PrepressLogo } from "@/components/brand-assets";
import { Button } from "@/components/ui/button";

export default function AuthPage() {
  const { signInDemo, showToast } = usePrepress();
  const [tab, setTab] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "signup") {
      setTab("signup");
    } else if (params.get("mode") === "login") {
      setTab("login");
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim() || "designer@prepress.app";
    signInDemo(cleaned);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f7faf5] text-[#1d352a]">
      <div className="lg:col-span-5 bg-white border-r border-[#e2e8f0] p-7 sm:p-10 lg:p-14 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2.5 group">
            <PrepressLogo size={36} />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#1d352a]">
              Prepress
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#52685d] hover:text-[#1d352a]"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back</span>
          </Link>
        </div>

        <div className="w-full max-w-sm mx-auto my-10 flex flex-col gap-6">
          <div className="grid grid-cols-2 rounded-full border border-[#e2e8f0] bg-[#f1f5f9] p-1">
            <button
              type="button"
              onClick={() => setTab("login")}
              className={`rounded-full py-2 text-sm font-semibold transition-all cursor-pointer ${
                tab === "login"
                  ? "bg-white text-[#1d352a] shadow-xs"
                  : "text-[#52685d] hover:text-[#1d352a]"
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              onClick={() => setTab("signup")}
              className={`rounded-full py-2 text-sm font-semibold transition-all cursor-pointer ${
                tab === "signup"
                  ? "bg-white text-[#1d352a] shadow-xs"
                  : "text-[#52685d] hover:text-[#1d352a]"
              }`}
            >
              Sign up
            </button>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-[#1d352a]">
              {tab === "login" ? "Welcome back" : "Create your workspace"}
            </h1>
            <p className="text-sm text-[#52685d] leading-relaxed">
              {tab === "login"
                ? "Sign in to sync your Green Coins, saved printer profiles, and Pro quota."
                : "Start inspecting PDFs, Word docs, and photos privately in your browser."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {tab === "signup" && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="text-xs font-semibold text-[#334155] block">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  placeholder="Alex Rivera"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-full border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm text-[#1d352a] outline-none transition-colors focus:border-[#ea580c] focus-visible:ring-2 focus-visible:ring-[#ea580c]/30"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="text-xs font-semibold text-[#334155] block">
                Email address
              </label>
              <div className="relative">
                <Mail className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  placeholder="you@university.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-full border border-[#e2e8f0] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1d352a] outline-none transition-colors focus:border-[#ea580c] focus-visible:ring-2 focus-visible:ring-[#ea580c]/30"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="auth-pass" className="text-xs font-semibold text-[#334155]">
                  Password
                </label>
                {tab === "login" && (
                  <button
                    type="button"
                    onClick={() =>
                      showToast("Password reset links activate once Phase 2 database auth is connected.")
                    }
                    className="text-xs font-semibold text-[#9a3412] hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-pass"
                  type="password"
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-full border border-[#e2e8f0] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1d352a] outline-none transition-colors focus:border-[#ea580c] focus-visible:ring-2 focus-visible:ring-[#ea580c]/30"
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-11 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-semibold shadow-md pressable mt-1"
            >
              {tab === "login" ? "Log in to Prepress" : "Create free account"}
            </Button>
          </form>

          <div className="relative flex items-center justify-center">
            <span className="w-full border-t border-[#e2e8f0]" />
            <span className="bg-white px-3 text-xs text-[#64748b] absolute">or</span>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => signInDemo("google-user@prepress.app")}
            className="w-full h-11 rounded-full border-[#e2e8f0] bg-white hover:bg-[#f8fafc] text-[#1d352a] text-sm font-semibold gap-2.5 pressable"
          >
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
          </Button>

          <ul className="space-y-2 text-[13px] text-[#334155] pt-1">
            <li className="flex items-center gap-2">
              <Check className="size-4 text-[#16a34a] shrink-0" />
              <span>Files stay 100% in your browser</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="size-4 text-[#16a34a] shrink-0" />
              <span>No credit card required to start</span>
            </li>
            <li className="flex items-center gap-2">
              <Check className="size-4 text-[#16a34a] shrink-0" />
              <span>Cancel anytime in one click</span>
            </li>
          </ul>
        </div>

        <div className="text-xs text-[#64748b] flex items-center justify-between">
          <span>Your workspace · Browser-private preflight</span>
          <Link href="/privacy" className="hover:underline">
            Privacy
          </Link>
        </div>
      </div>

      <div className="lg:col-span-7 bg-gradient-to-br from-[#f8fafc] via-[#f1f6f1] to-[#eef4ec] p-8 sm:p-12 lg:p-16 flex flex-col items-center justify-center relative overflow-hidden">
        <div className="w-full max-w-lg space-y-5 relative z-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#dce7d8] px-3.5 py-1.5 text-xs font-bold text-[#15803d] shadow-xs">
              <span className="size-2 rounded-full bg-[#16a34a]" />
              Example preview · Score 64 → 98
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-white border border-[#e2e8f0] px-3.5 py-1.5 text-xs font-bold text-[#9a3412] shadow-xs">
              Sample print savings
            </span>
          </div>

          <div className="rounded-2xl bg-white border border-[#e2e8f0] shadow-[0_24px_56px_-22px_rgba(15,23,42,0.16)] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-[#1d352a]">
                  Thesis_Final_Draft.pdf
                </div>
                <div className="font-measure text-xs text-[#64748b]">
                  42 pages · ISO A4 · Spiral 15 mm
                </div>
              </div>
              <span className="rounded-full bg-[#ecfdf3] border border-[#bbf7d0] px-3 py-1 text-xs font-bold text-[#15803d]">
                Print-ready
              </span>
            </div>

            <div className="relative rounded-xl border border-[#e2e8f0] bg-[#f8fafc] h-64 overflow-hidden grid grid-cols-2">
              <div className="relative p-4 bg-[#fffdfb] border-r-2 border-[#f97316]">
                <div className="absolute inset-y-0 left-0 w-4 bg-[#fef3c7] border-r border-[#b45309]/50" />
                <div className="absolute inset-x-0 bottom-0 h-5 bg-[#fee2e2] border-t border-dashed border-[#dc2626]" />
                <div className="pl-2 space-y-2">
                  <span className="inline-block text-[10px] font-bold text-[#9a3412] bg-[#ffedd5] px-2 py-0.5 rounded-full">
                    Before fix
                  </span>
                  <div className="h-2.5 w-4/5 bg-[#e2e8f0] rounded" />
                  <div className="h-2 w-full bg-[#e2e8f0] rounded" />
                  <div className="h-2 w-11/12 bg-[#e2e8f0] rounded" />
                  <div className="h-16 rounded border border-[#f97316]/40 bg-[#fff7ed]" />
                </div>
              </div>

              <div className="relative p-4 bg-white">
                <div className="h-full border border-dashed border-[#16a34a]/70 rounded p-2.5 space-y-2">
                  <span className="inline-block text-[10px] font-bold text-[#15803d] bg-[#dcfce7] px-2 py-0.5 rounded-full">
                    Auto-Fixed
                  </span>
                  <div className="h-2.5 w-4/5 bg-[#dcfce7] rounded" />
                  <div className="h-2 w-full bg-[#eef4eb] rounded" />
                  <div className="h-2 w-5/6 bg-[#eef4eb] rounded" />
                  <div className="h-14 rounded border border-[#16a34a]/35 bg-[#f4fbf6]" />
                </div>
              </div>

              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-8 rounded-full bg-[#ea580c] border-2 border-white shadow-md flex items-center justify-center text-white text-xs font-bold">
                ⇄
              </div>
            </div>
          </div>

          <div className="rounded-xl bg-white/90 border border-[#e2e8f0] px-4 py-3 flex items-center justify-between text-xs shadow-xs">
            <span className="inline-flex items-center gap-2 font-semibold text-[#1d352a]">
              <Camera className="size-4 text-[#ea580c]" />
              <span>Camera real-size preview · 1:1 A4 desk overlay verified</span>
            </span>
            <span className="font-measure font-bold text-[#16a34a]">100%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
