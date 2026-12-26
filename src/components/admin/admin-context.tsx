"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CreditCard,
  FileText,
  Gem,
  Headphones,
  KeyRound,
  Loader2,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Tag,
  Users,
} from "lucide-react";
import { PrepressLogo } from "@/components/brand-assets";
import { Button } from "@/components/ui/button";
import NotFound from "@/app/not-found";

export interface AdminIdentity {
  id: number;
  email: string;
  name: string;
  role: "super_admin" | "admin";
  isActive: boolean;
  totpEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export type AdminTab =
  | "overview"
  | "customers"
  | "subscriptions"
  | "promo"
  | "payments"
  | "website"
  | "legal"
  | "support"
  | "activity"
  | "admins";

interface AdminShellContextValue {
  admin: AdminIdentity;
  setAdmin: React.Dispatch<React.SetStateAction<AdminIdentity | null>>;
  tab: AdminTab;
  setTab: (next: AdminTab) => void;
  sidebarOpen: boolean;
  setSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  openProfileEditSignal: number;
  openSupportCount: number;
  setOpenSupportCount: React.Dispatch<React.SetStateAction<number>>;
  refreshAdminSession: () => Promise<void>;
}

const AdminShellContext = createContext<AdminShellContextValue | null>(null);

export function useAdminShell() {
  const ctx = useContext(AdminShellContext);
  if (!ctx) throw new Error("useAdminShell must be used inside AdminShellProvider");
  return ctx;
}

const VALID_TABS: AdminTab[] = [
  "overview",
  "customers",
  "subscriptions",
  "promo",
  "payments",
  "website",
  "legal",
  "support",
  "activity",
  "admins",
];

export function AdminShellProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [booting, setBooting] = useState(true);
  const [dbConfigured, setDbConfigured] = useState(true);
  const [adminLoginAllowed, setAdminLoginAllowed] = useState(false);
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [tab, setTabState] = useState<AdminTab>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [openProfileEditSignal, setOpenProfileEditSignal] = useState(0);
  const [openSupportCount, setOpenSupportCount] = useState(0);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginStep, setLoginStep] = useState<"creds" | "2fa">("creds");
  const [loginTotp, setLoginTotp] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState<string | null>(null);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/me", { cache: "no-store" });
      const data = await res.json();
      setDbConfigured(Boolean(data.dbConfigured));
      setAdminLoginAllowed(Boolean(data.adminLoginAllowed));
      setAdmin(data.admin || null);
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const adminId = admin?.id ?? null;

  useEffect(() => {
    if (!adminId) return;
    fetch("/api/admin/support?status=open", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.counts && typeof data.counts.open === "number") {
          setOpenSupportCount(data.counts.open);
        }
      })
      .catch(() => {});
  }, [adminId]);

  useEffect(() => {
    if (pathname.startsWith("/admin/activity")) {
      setTabState("activity");
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tab") as AdminTab | null;
    if (t && VALID_TABS.includes(t)) {
      setTabState(t);
    } else if (params.get("customer")) {
      setTabState("customers");
    }
  }, [pathname]);

  const setTab = useCallback(
    (next: AdminTab) => {
      setTabState(next);
      if (pathname !== "/admin") {
        router.push(`/admin?tab=${next}`);
      } else if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", next);
        if (next !== "customers") url.searchParams.delete("customer");
        window.history.replaceState({}, "", url.toString());
      }
    },
    [pathname, router]
  );

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginErr(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginErr(data.error || "Sign in failed.");
        return;
      }
      if (data.requires2fa) {
        setLoginStep("2fa");
        return;
      }
      await checkSession();
    } catch {
      setLoginErr("Could not reach admin server.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleAdmin2faLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginErr(null);
    try {
      const res = await fetch("/api/admin/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify-login", code: loginTotp }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginErr(data.error || "Invalid authenticator code.");
        return;
      }
      setLoginStep("creds");
      setLoginTotp("");
      await checkSession();
    } catch {
      setLoginErr("Verification failed.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleAdminLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setAdmin(null);
    setLoginPassword("");
    await checkSession();
    if (pathname !== "/admin") router.push("/admin");
  };

  useEffect(() => {
    if (!booting && !admin && !adminLoginAllowed) {
      document.title = "Page not found | Prepress";
    }
  }, [booting, admin, adminLoginAllowed]);

  if (booting) {
    return (
      <div
        suppressHydrationWarning
        className="min-h-screen bg-[#f7faf5] flex items-center justify-center"
      >
        <Loader2 className="size-8 animate-spin text-[#ea580c]" />
      </div>
    );
  }

  if (!admin && !adminLoginAllowed) {
    return <NotFound />;
  }

  if (!admin) {
    return (
      <div className="min-h-screen bg-[#f7faf5] flex items-center justify-center p-5 text-[#1d352a]">
        <div className="w-full max-w-md rounded-3xl bg-white border border-[#dce7d8] p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <PrepressLogo size={36} />
              <div>
                <div className="font-display text-lg font-extrabold leading-none">Prepress Admin</div>
                <div className="text-[11px] text-[#52685d] mt-0.5">Operations &amp; Security Console</div>
              </div>
            </div>
            <Link href="/" className="text-xs font-semibold text-[#52685d] hover:text-[#16a34a]">
              Site →
            </Link>
          </div>

          {!dbConfigured && (
            <div className="rounded-xl bg-[#fff5eb] border border-[#fdba74] p-3.5 text-xs text-[#9a3412]">
              Database connection is not configured yet.
            </div>
          )}

          {loginErr && (
            <div className="rounded-xl bg-[#fef2f2] border border-[#fecaca] p-3 text-xs text-[#991b1b] flex items-center gap-2">
              <AlertTriangle className="size-4 shrink-0" />
              <span>{loginErr}</span>
            </div>
          )}

          {loginStep === "creds" ? (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="adm-email" className="text-xs font-bold text-[#3d5448] block">
                  Administrator Email
                </label>
                <input
                  id="adm-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3.5 text-sm outline-none focus:border-[#ea580c]"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="adm-pass" className="text-xs font-bold text-[#3d5448] block">
                  Password
                </label>
                <input
                  id="adm-pass"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full h-11 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3.5 text-sm outline-none focus:border-[#ea580c]"
                />
              </div>
              <Button
                type="submit"
                disabled={loginBusy || !dbConfigured}
                className="w-full h-11 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold"
              >
                {loginBusy ? "Authenticating..." : "Sign in to Admin Console"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleAdmin2faLogin} className="space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-lg font-extrabold inline-flex items-center gap-2">
                  <KeyRound className="size-4 text-[#ea580c]" />
                  Authenticator Verification
                </h2>
                <p className="text-xs text-[#52685d]">
                  Enter the 6-digit code from your authenticator app to complete sign-in.
                </p>
              </div>
              <input
                inputMode="numeric"
                maxLength={6}
                required
                placeholder="000000"
                value={loginTotp}
                onChange={(e) => setLoginTotp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="w-full h-12 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-4 text-center font-measure text-2xl font-bold tracking-[0.35em]"
              />
              <Button
                type="submit"
                disabled={loginBusy || loginTotp.length !== 6}
                className="w-full h-11 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold"
              >
                {loginBusy ? "Verifying..." : "Verify & Open Admin"}
              </Button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const isSuperAdmin = admin.role === "super_admin";
  const adminInitial = (admin.name || admin.email || "A").trim().charAt(0).toUpperCase();

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "overview", label: "Overview & Visitors", icon: <BarChart3 className="size-4 shrink-0" /> },
    { id: "customers", label: "Customers", icon: <Users className="size-4 shrink-0" /> },
    { id: "subscriptions", label: "Subscriptions", icon: <Receipt className="size-4 shrink-0" /> },
    { id: "promo", label: "Promo Codes", icon: <Tag className="size-4 shrink-0" /> },
    { id: "payments", label: "Payment Gateways", icon: <CreditCard className="size-4 shrink-0" /> },
    { id: "website", label: "Manage Website", icon: <SlidersHorizontal className="size-4 shrink-0" /> },
    { id: "legal", label: "Legal & Pages", icon: <FileText className="size-4 shrink-0" /> },
    {
      id: "support",
      label: "Support",
      icon: <Headphones className="size-4 shrink-0" />,
      badge: openSupportCount > 0 ? openSupportCount : undefined,
    },
    { id: "activity", label: "Live Activity", icon: <Activity className="size-4 shrink-0" /> },
  ];

  return (
    <AdminShellContext.Provider
      value={{
        admin,
        setAdmin,
        tab,
        setTab,
        sidebarOpen,
        setSidebarOpen,
        openProfileEditSignal,
        openSupportCount,
        setOpenSupportCount,
        refreshAdminSession: checkSession,
      }}
    >
      <div className="min-h-screen w-full bg-[#f7faf5] text-[#1d352a] flex">
        {sidebarOpen && (
          <aside className="w-64 min-w-64 max-w-64 shrink-0 sticky top-0 h-screen bg-white border-r border-[#dce7d8] p-4 flex flex-col justify-between overflow-y-auto z-30">
            <div className="space-y-6">
              <div className="flex items-center justify-between gap-2 px-1 pt-1">
                <Link href="/" className="flex items-center gap-2 min-w-0">
                  <PrepressLogo size={32} />
                  <div className="min-w-0">
                    <div className="font-display text-base font-extrabold leading-none truncate">
                      Prepress
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#ea580c] mt-0.5 truncate">
                      Admin Console
                    </div>
                  </div>
                </Link>
                <button
                  type="button"
                  title="Hide sidebar"
                  aria-label="Hide sidebar"
                  onClick={() => setSidebarOpen(false)}
                  className="size-8 rounded-lg border border-[#dce7d8] bg-[#f7faf5] hover:bg-[#fff5eb] hover:border-[#fdba74] text-[#3d5448] hover:text-[#ea580c] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <Menu className="size-4" />
                </button>
              </div>

              <nav className="flex flex-col gap-1">
                {navItems.map((item) => {
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                          : "text-[#52685d] hover:bg-[#f7faf5] hover:text-[#1d352a] border border-transparent"
                      }`}
                    >
                      {item.icon}
                      <span className="truncate flex-1 text-left">{item.label}</span>
                      {item.badge !== undefined && (
                        <span className="font-measure text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-[#ea580c] text-white shrink-0">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 mt-4 border-t border-[#edf3eb] space-y-2">
              <div className="rounded-2xl bg-[#fff5eb] border border-[#fed7aa]/70 p-3 flex items-center gap-3">
                <div className="size-10 rounded-full bg-[#ea580c] text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0 shadow-xs">
                  {adminInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-extrabold text-[#1d352a] truncate">{admin.name}</div>
                  <div
                    className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold ${
                      isSuperAdmin ? "text-[#ea580c]" : "text-[#15803d]"
                    }`}
                  >
                    {isSuperAdmin ? (
                      <Gem className="size-3.5 shrink-0" />
                    ) : (
                      <ShieldCheck className="size-3.5 shrink-0" />
                    )}
                    <span>{isSuperAdmin ? "Super Admin" : "Admin"}</span>
                  </div>
                </div>
                <button
                  type="button"
                  title="Account & 2FA Settings"
                  aria-label="Account and 2FA settings"
                  onClick={() => {
                    setOpenProfileEditSignal((n) => n + 1);
                    setTab("admins");
                  }}
                  className="size-9 rounded-xl bg-white border border-[#fed7aa] text-[#ea580c] hover:bg-[#fff7ed] hover:border-[#ea580c] flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-2xs"
                >
                  <Settings className="size-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleAdminLogout()}
                className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#52685d] hover:text-[#ea580c] hover:bg-[#fff5eb]/60 transition-colors cursor-pointer"
              >
                <LogOut className="size-4 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        )}

        <div className="flex-1 min-w-0 w-full flex flex-col">
          {!sidebarOpen && (
            <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-[#dce7d8] px-5 sm:px-8 h-14 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  title="Show sidebar"
                  aria-label="Show sidebar"
                  onClick={() => setSidebarOpen(true)}
                  className="size-9 rounded-xl border border-[#cde0ca] bg-[#f7faf5] hover:bg-[#fff5eb] hover:border-[#fdba74] text-[#1d352a] hover:text-[#ea580c] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Menu className="size-4" />
                </button>
                <Link href="/" className="flex items-center gap-2">
                  <PrepressLogo size={26} />
                  <span className="font-display text-sm font-extrabold text-[#1d352a]">
                    Prepress Admin Console
                  </span>
                </Link>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  isSuperAdmin ? "text-[#ea580c]" : "text-[#15803d]"
                }`}
              >
                {isSuperAdmin ? <Gem className="size-3.5" /> : <ShieldCheck className="size-3.5" />}
                <span>{admin.name}</span>
              </span>
            </div>
          )}

          <main className="flex-1 w-full min-w-0 p-5 sm:p-8">
            <div className="w-full max-w-[1320px] mx-auto space-y-6">{children}</div>
          </main>
        </div>
      </div>
    </AdminShellContext.Provider>
  );
}
