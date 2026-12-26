"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Laptop,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Shield,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Unlink,
  User,
} from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";
import { usePrepress } from "@/context/prepress-context";
import { Button } from "@/components/ui/button";
import { Shimmer } from "@/components/ui/shimmer";
import { PLAN_SPECS, PlanTier } from "@/lib/plans";
import { evaluatePasswordRules, normalizeDisplayName } from "@/lib/password-policy";
import { ProfileSubscriptionTab } from "@/components/profile-subscription-tab";

interface ProfileUser {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  planTier: PlanTier;
  monthlyRunsUsed: number;
  greenCoins: number;
  bonusRuns: number;
  timezone: string;
  totpEnabled: boolean;
  hasPassword: boolean;
  googleConnected: boolean;
  googleEmail: string | null;
  createdAt: string;
}

interface SessionRow {
  id: string;
  ip: string | null;
  device_label: string | null;
  timezone: string | null;
  created_at: string;
  current: boolean;
}

type AccountSection = "profile" | "subscription" | "security" | "connections";

export default function ProfilePage() {
  const router = useRouter();
  const { refreshServerUsage, showToast, signOutAccount } = usePrepress();
  const [section, setSection] = useState<AccountSection>("profile");
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<ProfileUser | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);

  const [name, setName] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [showNewPw, setShowNewPw] = useState(false);
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const [banner, setBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [totpSetup, setTotpSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [totpBusy, setTotpBusy] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [revokingScope, setRevokingScope] = useState<"others" | "all" | null>(null);
  const [disconnectingGoogle, setDisconnectingGoogle] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const pwEval = evaluatePasswordRules(newPassword);
  const confirmMismatch = confirmNewPassword.length > 0 && confirmNewPassword !== newPassword;

  const loadProfile = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      const data = await res.json();
      if (data.user) {
        const u = data.user as ProfileUser;
        setUser(u);
        setName((u.name || "").toUpperCase());
        setTimezone(
          u.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
        );
        setSessions(data.sessions || []);
      } else {
        setUser(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab") as AccountSection | null;
    if (tabParam && ["profile", "subscription", "security", "connections"].includes(tabParam)) {
      setSection(tabParam);
    }
    if (params.get("linked") === "google") {
      setSection("connections");
      setBanner({ type: "ok", text: "Google account connected to your Prepress profile." });
    } else if (params.get("error") === "google_not_configured") {
      setSection("connections");
      setBanner({
        type: "err",
        text: "Google Sign-In is not configured on this server yet.",
      });
    } else if (params.get("error") === "google_already_linked") {
      setSection("connections");
      setBanner({
        type: "err",
        text: "That Google account is already linked to another Prepress user.",
      });
    }
  }, [loadProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    const upperName = normalizeDisplayName(name);
    if (upperName.length < 2) {
      setBanner({ type: "err", text: "Please enter your full name." });
      return;
    }
    setSavingProfile(true);
    setBanner(null);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: upperName, timezone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update profile.");
      setUser(data.user);
      setName(data.user.name);
      await refreshServerUsage();
      setBanner({ type: "ok", text: "Profile details saved." });
      showToast("Profile updated.");
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not save changes.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingPw) return;
    setBanner(null);
    if (!pwEval.allMet) {
      setBanner({ type: "err", text: pwEval.error || "Password does not meet requirements." });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setBanner({ type: "err", text: "New passwords do not match." });
      return;
    }
    setSavingPw(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not update password.");
      setUser(data.user);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmNewPassword("");
      setBanner({ type: "ok", text: "Password updated. Other signed-in devices were signed out." });
      showToast("Password updated.");
      await loadProfile(true);
    } catch (err) {
      setBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update password.",
      });
    } finally {
      setSavingPw(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    if (disconnectingGoogle) return;
    setDisconnectingGoogle(true);
    setBanner(null);
    try {
      const res = await fetch("/api/auth/google/disconnect", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: "err", text: data.error || "Could not disconnect Google." });
        return;
      }
      showToast("Google account disconnected.");
      await loadProfile(true);
    } finally {
      setDisconnectingGoogle(false);
    }
  };

  const handleStart2faSetup = async () => {
    if (totpBusy) return;
    setTotpBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/auth/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "setup" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start 2FA setup.");
      setTotpSetup({ secret: data.secret, qrDataUrl: data.qrDataUrl });
      setTotpCode("");
    } catch (err) {
      setBanner({ type: "err", text: err instanceof Error ? err.message : "2FA setup failed." });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleConfirm2fa = async () => {
    if (totpBusy || totpCode.length !== 6) return;
    setTotpBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/auth/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enable", code: totpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid verification code.");
      setTotpSetup(null);
      setTotpCode("");
      setBanner({ type: "ok", text: "Two-factor authentication is now enabled." });
      showToast("Two-factor authentication enabled.");
      await loadProfile(true);
    } catch (err) {
      setBanner({ type: "err", text: err instanceof Error ? err.message : "Could not enable 2FA." });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleDisable2fa = async () => {
    if (totpBusy) return;
    const code = (window.prompt("Enter your 6-digit authenticator code to turn off 2FA:") || "")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (code.length !== 6) {
      if (code.length > 0) {
        setBanner({ type: "err", text: "Please enter a valid 6-digit authenticator code." });
      }
      return;
    }
    setTotpBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/auth/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "disable", code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not disable 2FA.");
      setTotpSetup(null);
      setBanner({ type: "ok", text: "Two-factor authentication turned off." });
      showToast("Two-factor authentication disabled.");
      await loadProfile(true);
    } catch (err) {
      setBanner({ type: "err", text: err instanceof Error ? err.message : "Could not disable 2FA." });
    } finally {
      setTotpBusy(false);
    }
  };

  const handleRevokeSession = async (id: string) => {
    if (revokingId || revokingScope) return;
    setRevokingId(id);
    setBanner(null);
    try {
      const res = await fetch(`/api/auth/sessions?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not sign out session.");
      if (data.signedOutCurrent) {
        await refreshServerUsage();
        router.push("/auth");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== id));
      showToast("Device signed out.");
    } catch (err) {
      setBanner({ type: "err", text: err instanceof Error ? err.message : "Failed to sign out device." });
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeScope = async (scope: "others" | "all") => {
    if (revokingId || revokingScope) return;
    if (
      scope === "all" &&
      !confirm("Log out of all active sessions, including this browser?")
    ) {
      return;
    }
    setRevokingScope(scope);
    setBanner(null);
    try {
      const res = await fetch(`/api/auth/sessions?scope=${scope}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not revoke sessions.");
      if (scope === "all") {
        await refreshServerUsage();
        showToast("Signed out of all sessions.");
        router.push("/auth");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.current));
      setBanner({ type: "ok", text: "Signed out all other devices." });
      showToast("Other devices signed out.");
    } catch (err) {
      setBanner({ type: "err", text: err instanceof Error ? err.message : "Session sign-out failed." });
    } finally {
      setRevokingScope(null);
    }
  };

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOutAccount();
      router.push("/");
    } finally {
      setSigningOut(false);
    }
  };

  const formatLocal = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  const displayName = (user?.name || "").toUpperCase();
  const initial = (displayName || user?.email || "U").charAt(0).toUpperCase();
  const hasOtherSessions = sessions.some((s) => !s.current);

  const navTabs: { id: AccountSection; label: string; icon: React.ReactNode }[] = [
    { id: "profile", label: "Profile", icon: <User className="size-4 shrink-0" /> },
    { id: "subscription", label: "Subscription", icon: <CreditCard className="size-4 shrink-0" /> },
    { id: "security", label: "Security", icon: <Shield className="size-4 shrink-0" /> },
    { id: "connections", label: "Connected Logins", icon: <Link2 className="size-4 shrink-0" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#f7faf5] text-[#1d352a]">
      <SiteHeader />

      <main className="flex-1 max-w-[1120px] w-full mx-auto px-5 sm:px-8 py-9 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-extrabold tracking-[-0.025em] text-[#1d352a]">
              Account Settings
            </h1>
            <p className="text-sm text-[#52685d] mt-1">
              Manage your personal details, password, two-factor authentication, and active devices.
            </p>
          </div>
          {user && (
            <Link
              href="/coins"
              className="inline-flex items-center gap-2 rounded-full bg-white border border-[#cde0ca] hover:border-[#16a34a] px-4 py-2 text-xs font-bold text-[#1d352a] shadow-2xs transition-colors"
            >
              <Coins className="size-3.5 text-[#16a34a]" />
              <span>Coin Ledger ({user.greenCoins})</span>
            </Link>
          )}
        </div>

        {banner && (
          <div
            className={`rounded-xl border px-4 py-3 text-xs font-medium flex items-center gap-2 ${
              banner.type === "ok"
                ? "bg-[#ecfdf3] border-[#bbf7d0] text-[#166534]"
                : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
            }`}
          >
            {banner.type === "ok" ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <AlertTriangle className="size-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4 lg:col-span-3 rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4">
              <div className="flex items-center gap-3">
                <Shimmer className="size-11 rounded-full" />
                <div className="space-y-1.5 flex-1">
                  <Shimmer className="h-4 w-28" />
                  <Shimmer className="h-3 w-36" />
                </div>
              </div>
              <Shimmer className="h-10 w-full rounded-xl" />
              <Shimmer className="h-10 w-full rounded-xl" />
              <Shimmer className="h-10 w-full rounded-xl" />
            </div>
            <div className="md:col-span-8 lg:col-span-9 space-y-6">
              <div className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4">
                <Shimmer className="h-5 w-44" />
                <Shimmer className="h-10 w-full rounded-xl" />
                <Shimmer className="h-10 w-full rounded-xl" />
                <Shimmer className="h-10 w-32 rounded-full" />
              </div>
            </div>
          </div>
        ) : !user ? (
          <div className="rounded-2xl bg-white border border-[#dce7d8] p-10 text-center space-y-4">
            <h2 className="font-display text-xl font-extrabold text-[#1d352a]">
              Sign in to manage your Prepress profile
            </h2>
            <p className="text-sm text-[#52685d] max-w-md mx-auto">
              Create an account or sign in to link Google login, enable Two-Factor Authentication, and manage your active sessions.
            </p>
            <div className="flex items-center justify-center gap-3">
              <Link
                href="/auth"
                className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold text-sm px-6 py-2.5"
              >
                Log in
              </Link>
              <Link
                href="/auth?mode=signup"
                className="rounded-full border border-[#cde0ca] bg-white hover:bg-[#f7faf5] text-[#1d352a] font-bold text-sm px-6 py-2.5"
              >
                Sign up
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-4 lg:col-span-3 space-y-3">
              <nav aria-label="Account navigation" className="md:hidden overflow-x-auto pb-1">
                <div className="flex gap-2 w-max">
                  {navTabs.map((item) => {
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSection(item.id);
                          setBanner(null);
                        }}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs font-bold whitespace-nowrap cursor-pointer ${
                          active
                            ? "bg-[#ecfdf3] border-[#bbf7d0] text-[#15803d]"
                            : "bg-white border-[#dce7d8] text-[#52685d]"
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </nav>

              <aside className="hidden md:block bg-white border border-[#dce7d8] rounded-2xl p-5 space-y-4 shadow-2xs sticky top-24">
                <div className="flex items-center gap-3 pb-4 border-b border-[#edf3eb]">
                  <div className="size-11 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                    {initial}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-[#1d352a] truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] text-[#52685d] truncate">{user.email}</div>
                    <span className="inline-block mt-1 rounded-full bg-[#f7faf5] border border-[#cde0ca] px-2 py-0.5 text-[10px] font-bold text-[#15803d]">
                      {PLAN_SPECS[user.planTier].name} Plan
                    </span>
                  </div>
                </div>

                <nav aria-label="Account sections" className="space-y-1">
                  {navTabs.map((item) => {
                    const active = section === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSection(item.id);
                          setBanner(null);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer ${
                          active
                            ? "bg-[#ecfdf3] text-[#15803d] font-bold border border-[#bbf7d0]"
                            : "text-[#52685d] hover:bg-[#f7faf5] hover:text-[#1d352a] font-semibold border border-transparent"
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                <div className="pt-3 border-t border-[#edf3eb]">
                  <button
                    type="button"
                    disabled={signingOut}
                    onClick={() => void handleSignOut()}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#52685d] hover:text-[#ea580c] hover:bg-[#fff5eb]/70 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {signingOut ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <LogOut className="size-4" />
                    )}
                    <span>{signingOut ? "Signing out..." : "Sign out"}</span>
                  </button>
                </div>
              </aside>
            </div>

            <div className="md:col-span-8 lg:col-span-9 space-y-6">
              {section === "profile" && (
                <>
                  <form
                    onSubmit={handleSaveProfile}
                    className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4 shadow-2xs"
                  >
                    <div className="flex items-center justify-between pb-3 border-b border-[#edf3eb]">
                      <h2 className="font-display text-base font-extrabold text-[#1d352a] inline-flex items-center gap-2">
                        <User className="size-4 text-[#16a34a]" />
                        <span>Personal Details</span>
                      </h2>
                      <span className="text-xs text-[#52685d]">
                        Member since{" "}
                        {new Intl.DateTimeFormat(undefined, {
                          month: "short",
                          year: "numeric",
                        }).format(new Date(user.createdAt))}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="prof-name" className="text-xs font-bold text-[#3d5448] block">
                        Full Name
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        required
                        disabled={savingProfile}
                        value={name}
                        onChange={(e) => setName(e.target.value.toUpperCase())}
                        className="w-full h-11 rounded-xl border border-[#cde0ca] bg-[#f7faf5] focus:bg-white px-3.5 text-sm uppercase font-semibold text-[#1d352a] focus:border-[#ea580c] outline-none transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs font-bold text-[#3d5448] block">Email</span>
                      <div className="min-h-11 px-3.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] text-sm text-[#52685d] flex items-center gap-2.5">
                        <Mail className="size-4 text-[#16a34a] shrink-0" />
                        <span className="truncate">{user.email}</span>
                        <span className="ml-auto rounded-full bg-[#ecfdf3] border border-[#bbf7d0] px-2.5 py-0.5 text-[11px] font-bold text-[#15803d] shrink-0">
                          Verified
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="prof-tz" className="text-xs font-bold text-[#3d5448] block">
                        Local Timezone
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="prof-tz"
                          type="text"
                          disabled={savingProfile}
                          value={timezone}
                          onChange={(e) => setTimezone(e.target.value)}
                          className="flex-1 h-11 rounded-xl border border-[#cde0ca] bg-[#f7faf5] focus:bg-white px-3.5 text-sm font-measure text-[#1d352a] focus:border-[#ea580c] outline-none transition-colors"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          disabled={savingProfile}
                          onClick={() =>
                            setTimezone(
                              Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
                            )
                          }
                          className="h-11 rounded-xl gap-1.5 text-xs font-bold border-[#cde0ca]"
                        >
                          <Globe className="size-3.5 text-[#16a34a]" />
                          <span>Detect</span>
                        </Button>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      disabled={savingProfile}
                      className="h-10 rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white font-bold px-6 gap-2"
                    >
                      {savingProfile && <Loader2 className="size-4 animate-spin" />}
                      <span>{savingProfile ? "Saving..." : "Save Details"}</span>
                    </Button>
                  </form>

                  <form
                    onSubmit={handleSavePassword}
                    className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4 shadow-2xs"
                  >
                    <input
                      type="email"
                      name="username"
                      autoComplete="username"
                      value={user.email}
                      readOnly
                      tabIndex={-1}
                      aria-hidden="true"
                      className="sr-only"
                    />
                    <h2 className="font-display text-base font-extrabold text-[#1d352a] inline-flex items-center gap-2 pb-3 border-b border-[#edf3eb] w-full">
                      <Lock className="size-4 text-[#ea580c]" />
                      <span>{user.hasPassword ? "Change Password" : "Set Account Password"}</span>
                    </h2>

                    {user.hasPassword && (
                      <div className="space-y-1.5">
                        <label htmlFor="cur-pw" className="text-xs font-bold text-[#3d5448] block">
                          Current Password
                        </label>
                        <div className="relative">
                          <input
                            id="cur-pw"
                            type={showCurrentPw ? "text" : "password"}
                            autoComplete="current-password"
                            required
                            disabled={savingPw}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            className="w-full h-11 rounded-xl border border-[#cde0ca] bg-[#f7faf5] focus:bg-white pl-3.5 pr-10 text-sm outline-none focus:border-[#ea580c]"
                          />
                          <button
                            type="button"
                            tabIndex={-1}
                            aria-label={showCurrentPw ? "Hide current password" : "Show current password"}
                            onClick={() => setShowCurrentPw((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#1d352a] cursor-pointer p-1"
                          >
                            {showCurrentPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label htmlFor="new-pw" className="text-xs font-bold text-[#3d5448] block">
                          New Password
                        </label>
                        <div className="relative">
                          <input
                            id="new-pw"
                            type={showNewPw ? "text" : "password"}
                            autoComplete="new-password"
                            required
                            minLength={8}
                            disabled={savingPw}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            className="w-full h-11 rounded-xl border border-[#cde0ca] bg-[#f7faf5] focus:bg-white pl-3.5 pr-10 text-sm outline-none focus:border-[#ea580c]"
                          />
                          <button
                            type="button"
                            tabIndex={-1}
                            aria-label={showNewPw ? "Hide new password" : "Show new password"}
                            onClick={() => setShowNewPw((v) => !v)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#1d352a] cursor-pointer p-1"
                          >
                            {showNewPw ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="confirm-new-pw"
                          className="text-xs font-bold text-[#3d5448] block"
                        >
                          Re-enter New Password
                        </label>
                        <input
                          id="confirm-new-pw"
                          type="password"
                          autoComplete="new-password"
                          required
                          minLength={8}
                          disabled={savingPw}
                          value={confirmNewPassword}
                          onChange={(e) => setConfirmNewPassword(e.target.value)}
                          className={`w-full h-11 rounded-xl border bg-[#f7faf5] focus:bg-white px-3.5 text-sm outline-none ${
                            confirmMismatch
                              ? "border-[#ef4444] focus:border-[#ef4444]"
                              : "border-[#cde0ca] focus:border-[#ea580c]"
                          }`}
                        />
                        {confirmMismatch && (
                          <p className="text-[11px] font-semibold text-[#dc2626]">
                            Passwords do not match
                          </p>
                        )}
                      </div>
                    </div>

                    {newPassword.length > 0 && !pwEval.allMet && (
                      <div className="flex flex-wrap gap-3 pt-0.5">
                        {pwEval.rules.map((rule) => (
                          <div
                            key={rule.id}
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors ${
                              rule.met ? "text-[#16a34a]" : "text-[#94a3b8]"
                            }`}
                          >
                            <span
                              className={`size-4 rounded-full flex items-center justify-center border transition-colors ${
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

                    <Button
                      type="submit"
                      disabled={savingPw || !pwEval.allMet || confirmNewPassword !== newPassword}
                      className="h-10 rounded-full bg-[#1d352a] hover:bg-[#2a4a3c] text-white font-bold px-6 gap-2"
                    >
                      {savingPw && <Loader2 className="size-4 animate-spin" />}
                      <span>{savingPw ? "Updating..." : "Update Password"}</span>
                    </Button>
                  </form>
                </>
              )}

              {section === "security" && (
                <>
                  <section className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-5 shadow-2xs">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        <span
                          className={`size-11 shrink-0 rounded-xl flex items-center justify-center ${
                            user.totpEnabled
                              ? "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                              : "bg-[#f7faf5] text-[#64748b] border border-[#dce7d8]"
                          }`}
                        >
                          {user.totpEnabled ? (
                            <ShieldCheck className="size-5" />
                          ) : (
                            <ShieldOff className="size-5" />
                          )}
                        </span>
                        <div>
                          <h2 className="font-display text-base font-extrabold text-[#1d352a]">
                            Two-Factor Authentication
                          </h2>
                          <p className="text-xs text-[#52685d] mt-1 leading-relaxed">
                            Use an authenticator app (Google Authenticator, Microsoft Authenticator, Authy) for a 6-digit verification code at sign-in.
                          </p>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold ${
                          user.totpEnabled
                            ? "bg-[#16a34a] text-white"
                            : "bg-[#f1f5f9] text-[#52685d]"
                        }`}
                      >
                        {user.totpEnabled ? "On" : "Off"}
                      </span>
                    </div>

                    {!user.totpEnabled && !totpSetup && (
                      <Button
                        type="button"
                        disabled={totpBusy}
                        onClick={() => void handleStart2faSetup()}
                        className="h-10 rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white font-bold px-5 gap-2"
                      >
                        {totpBusy ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <KeyRound className="size-4" />
                        )}
                        <span>Turn on Two-Factor Authentication</span>
                      </Button>
                    )}

                    {!user.totpEnabled && totpSetup && (
                      <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-5 items-start p-4 rounded-2xl bg-[#f7faf5] border border-[#cde0ca]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={totpSetup.qrDataUrl}
                          alt="2FA QR Code"
                          className="w-44 h-44 rounded-xl bg-white p-2 border border-[#dce7d8] mx-auto"
                        />
                        <div className="space-y-3 min-w-0">
                          <ol className="list-decimal pl-5 text-xs text-[#52685d] space-y-1">
                            <li>Scan the QR code with your authenticator app.</li>
                            <li>Or copy and enter this setup key manually:</li>
                          </ol>
                          <div className="flex items-center gap-2">
                            <code className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white border border-[#dce7d8] font-measure text-xs break-all">
                              {totpSetup.secret}
                            </code>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(totpSetup.secret);
                                setCopiedSecret(true);
                                setTimeout(() => setCopiedSecret(false), 1400);
                              }}
                              className="size-9 rounded-xl border border-[#dce7d8] bg-white flex items-center justify-center text-[#52685d] hover:text-[#ea580c] cursor-pointer shrink-0"
                            >
                              {copiedSecret ? (
                                <Check className="size-4 text-[#16a34a]" />
                              ) : (
                                <Copy className="size-4" />
                              )}
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <input
                              inputMode="numeric"
                              maxLength={6}
                              placeholder="6-digit code"
                              value={totpCode}
                              onChange={(e) =>
                                setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                              }
                              className="w-40 h-10 rounded-xl border border-[#cde0ca] bg-white px-3 font-measure text-sm font-bold tracking-widest text-center"
                            />
                            <Button
                              type="button"
                              disabled={totpBusy || totpCode.length !== 6}
                              onClick={() => void handleConfirm2fa()}
                              className="h-10 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-5 gap-2"
                            >
                              {totpBusy && <Loader2 className="size-4 animate-spin" />}
                              <span>Confirm &amp; Turn On</span>
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              disabled={totpBusy}
                              onClick={() => setTotpSetup(null)}
                              className="h-10 rounded-full px-4"
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}

                    {user.totpEnabled && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] px-4 py-3">
                        <span className="text-xs font-semibold text-[#166534] inline-flex items-center gap-2">
                          <ShieldCheck className="size-4 shrink-0" />
                          <span>Two-factor authentication is protecting your sign-ins.</span>
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={totpBusy}
                          onClick={() => void handleDisable2fa()}
                          className="rounded-full border-[#fecaca] text-[#b91c1c] hover:bg-[#fef2f2] text-xs font-bold gap-1.5"
                        >
                          {totpBusy && <Loader2 className="size-3.5 animate-spin" />}
                          <span>Turn off 2FA</span>
                        </Button>
                      </div>
                    )}
                  </section>

                  <section className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#edf3eb]">
                      <div>
                        <h2 className="font-display text-base font-extrabold text-[#1d352a]">
                          Signed-in Devices
                        </h2>
                        <p className="text-xs text-[#52685d] mt-0.5">
                          Review active browser sessions and sign out remotely anytime.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {hasOtherSessions && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={Boolean(revokingScope || revokingId)}
                            onClick={() => void handleRevokeScope("others")}
                            className="rounded-full border-[#cde0ca] text-xs font-bold gap-1.5"
                          >
                            {revokingScope === "others" && (
                              <Loader2 className="size-3.5 animate-spin" />
                            )}
                            <span>Sign out other devices</span>
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={Boolean(revokingScope || revokingId)}
                          onClick={() => void handleRevokeScope("all")}
                          className="rounded-full border-[#fecaca] bg-[#fef2f2] text-[#b91c1c] hover:bg-[#fee2e2] text-xs font-bold gap-1.5"
                        >
                          {revokingScope === "all" ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <LogOut className="size-3.5" />
                          )}
                          <span>Log out of all sessions</span>
                        </Button>
                      </div>
                    </div>

                    {sessions.length === 0 ? (
                      <p className="text-xs text-[#52685d]">No active sessions recorded.</p>
                    ) : (
                      <ul className="divide-y divide-[#edf3eb]">
                        {sessions.map((s) => {
                          const isMobile = /iphone|android|mobile|ipad/i.test(
                            s.device_label || ""
                          );
                          return (
                            <li
                              key={s.id}
                              className="py-3.5 flex items-center justify-between gap-3"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <span className="size-9 rounded-xl bg-[#f7faf5] border border-[#dce7d8] text-[#16a34a] flex items-center justify-center shrink-0">
                                  {isMobile ? (
                                    <Smartphone className="size-4" />
                                  ) : (
                                    <Laptop className="size-4" />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-[#1d352a] flex flex-wrap items-center gap-2">
                                    <span className="truncate">
                                      {s.device_label || "Web Browser"}
                                    </span>
                                    {s.current && (
                                      <span className="px-2 py-0.5 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[10px] font-bold text-[#15803d]">
                                        This device
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-xs text-[#52685d] font-measure mt-0.5">
                                    {s.ip ? `IP ${s.ip} · ` : ""}
                                    Signed in {formatLocal(s.created_at)}
                                  </div>
                                </div>
                              </div>
                              {!s.current && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={revokingId === s.id || Boolean(revokingScope)}
                                  onClick={() => void handleRevokeSession(s.id)}
                                  className="rounded-full text-xs font-bold border-[#dce7d8] hover:border-[#ef4444] hover:text-[#b91c1c] shrink-0 gap-1.5"
                                >
                                  {revokingId === s.id && (
                                    <Loader2 className="size-3.5 animate-spin" />
                                  )}
                                  <span>{revokingId === s.id ? "Signing out..." : "Sign out"}</span>
                                </Button>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>
                </>
              )}

              {section === "subscription" && (
                <ProfileSubscriptionTab onPlanRefreshed={refreshServerUsage} />
              )}

              {section === "connections" && (
                <section className="rounded-2xl bg-white border border-[#dce7d8] p-6 space-y-4 shadow-2xs">
                  <div className="pb-3 border-b border-[#edf3eb]">
                    <h2 className="font-display text-base font-extrabold text-[#1d352a] inline-flex items-center gap-2">
                      <Link2 className="size-4 text-[#ea580c]" />
                      <span>Connected Login Methods</span>
                    </h2>
                    <p className="text-xs text-[#52685d] mt-1">
                      Link Google to sign in with one click while keeping your account, plan, and Green Coins unified.
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#e2e8f0] bg-[#f7faf5] p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-[#1d352a] flex items-center gap-2">
                        <span>Google</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            user.googleConnected
                              ? "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                              : "bg-white text-[#52685d] border border-[#dce7d8]"
                          }`}
                        >
                          {user.googleConnected ? "Connected" : "Not connected"}
                        </span>
                      </div>
                      <p className="text-xs text-[#52685d]">
                        {user.googleConnected
                          ? `Linked to ${user.googleEmail}`
                          : "Connect your Google account for seamless one-click sign-in."}
                      </p>
                    </div>
                    {user.googleConnected ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={disconnectingGoogle}
                        onClick={() => void handleDisconnectGoogle()}
                        className="rounded-full gap-1.5 text-xs font-bold"
                      >
                        {disconnectingGoogle ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Unlink className="size-3.5" />
                        )}
                        <span>Disconnect</span>
                      </Button>
                    ) : (
                      <a
                        href="/api/auth/google?mode=link"
                        className="inline-flex items-center justify-center h-9 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-xs font-bold px-4"
                      >
                        Connect Google
                      </a>
                    )}
                  </div>

                  <div className="rounded-xl border border-[#e2e8f0] bg-[#f7faf5] p-4 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-sm font-bold text-[#1d352a] flex items-center gap-2">
                        <span>Email &amp; Password</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            user.hasPassword
                              ? "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                              : "bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]"
                          }`}
                        >
                          {user.hasPassword ? "Active" : "Not set"}
                        </span>
                      </div>
                      <p className="text-xs text-[#52685d]">
                        {user.hasPassword
                          ? "You can sign in directly with your verified email and password."
                          : "Set a password in the Profile tab so you can also sign in without Google."}
                      </p>
                    </div>
                    {!user.hasPassword && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setSection("profile")}
                        className="rounded-full text-xs font-bold"
                      >
                        Set Password
                      </Button>
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
