"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronRight,
  Coins,
  Copy,
  CreditCard,
  ExternalLink,
  Gem,
  Globe,
  KeyRound,
  MapPin,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  UserCheck,
  Users,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { AdminIdentity, useAdminShell } from "@/components/admin/admin-context";
import { ManageWebsitePanel } from "@/components/admin/manage-website-panel";
import { PaymentGatewaysPanel } from "@/components/admin/payment-gateways-panel";
import { SubscriptionsPanel } from "@/components/admin/subscriptions-panel";
import { PromoCodesPanel } from "@/components/admin/promo-codes-panel";
import { LegalCmsPanel } from "@/components/admin/legal-cms-panel";
import { SupportPanel } from "@/components/admin/support-panel";
import { AdminSelect } from "@/components/admin/admin-select";
import { AdminDatePicker } from "@/components/admin/admin-date-picker";
import { OverviewTrafficChart } from "@/components/admin/overview-traffic-chart";
import { DeleteActivityModal } from "@/components/admin/delete-activity-modal";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Shimmer } from "@/components/ui/shimmer";
import { CountryFlag } from "@/components/ui/country-flag";

interface OverviewData {
  kpis: {
    totalUsers: number;
    verifiedUsers: number;
    proUsers: number;
    businessUsers: number;
    blockedUsers: number;
    coinsInCirculation: number;
    todayVisitors: number;
    todayPageViews: number;
    monthVisitors: number;
    monthPageViews: number;
    todayChecks: number;
    blockedAttempts7d: number;
  };
  dailySeries: { day: string; visitors: number; views: number; runs: number }[];
  topCountries: { country: string; country_code?: string | null; flag: string | null; visitors: number }[];
  topReferrers: { source: string; visitors: number }[];
  deviceSplit: { device: string; visitors: number }[];
  topTools: { tool: string; runs: number; guest_runs: number }[];
}

interface ActivityRow {
  id: number;
  user_id: string | null;
  email: string | null;
  user_name: string | null;
  admin_id?: number | null;
  admin_name?: string | null;
  admin_role?: "super_admin" | "admin" | null;
  visitor_id: string | null;
  device_hash: string | null;
  event_type: string;
  tool_slug: string | null;
  file_kind: string | null;
  page_count: number | null;
  ipv4: string | null;
  ipv6: string | null;
  country: string | null;
  country_code?: string | null;
  city: string | null;
  flag_emoji: string | null;
  isp: string | null;
  org?: string | null;
  is_vpn: boolean;
  is_proxy: boolean;
  is_tor: boolean;
  device_label: string | null;
  path: string | null;
  created_at: string;
}

interface CustomerListRow {
  id: string;
  email: string;
  name: string;
  email_verified: boolean;
  plan_tier: string;
  monthly_runs_used: number;
  green_coins: number;
  bonus_runs: number;
  timezone: string;
  banned: boolean;
  ban_reason: string | null;
  totp_enabled: boolean;
  google_connected: boolean;
  last_seen_at: string;
  created_at: string;
  ipv4: string | null;
  ipv6?: string | null;
  country: string | null;
  country_code?: string | null;
  city: string | null;
  flag_emoji: string | null;
  device_label: string | null;
  is_vpn: boolean | null;
}

interface CustomerDetail {
  customer: CustomerListRow;
  identities: { provider: string; provider_email: string | null; linked_at: string }[];
  lastActivity: {
    ipv4?: string | null;
    ipv6?: string | null;
    country?: string | null;
    country_code?: string | null;
    region?: string | null;
    city?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    postal?: string | null;
    flag_emoji?: string | null;
    isp?: string | null;
    org?: string | null;
    timezone_id?: string | null;
    is_vpn?: boolean;
    vpn_service?: string | null;
    is_proxy?: boolean;
    is_tor?: boolean;
    device_label?: string | null;
    event_type?: string | null;
    created_at?: string | null;
  } | null;
  recentActivity: ActivityRow[];
  coinLedger: {
    id: number;
    delta: number;
    balance_after: number;
    reason: string;
    tool_slug: string | null;
    description: string | null;
    created_at: string;
  }[];
}

function fmtLocal(iso?: string | null): string {
  if (!iso) return "Never";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

export default function AdminPage() {
  const { admin, setAdmin, tab, setTab, openProfileEditSignal, setOpenSupportCount } = useAdminShell();

  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);

  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [activityTotalCount, setActivityTotalCount] = useState(0);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityScope, setActivityScope] = useState<"all" | "guests" | "signed_in">("all");
  const [activityFilter, setActivityFilter] = useState("all");
  const [activityQuery, setActivityQuery] = useState("");
  const [activityDateMode, setActivityDateMode] = useState<"all" | "today" | "yesterday" | "custom">("all");
  const [activityCustomDate, setActivityCustomDate] = useState("");
  const [deleteActivityOpen, setDeleteActivityOpen] = useState(false);
  const [syncSeconds, setSyncSeconds] = useState("15");

  const [customers, setCustomers] = useState<CustomerListRow[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [custQuery, setCustQuery] = useState("");
  const [custPlan, setCustPlan] = useState("all");
  const [custStatus, setCustStatus] = useState("all");
  const [selectedCustId, setSelectedCustId] = useState<string | null>(null);
  const [custDetail, setCustDetail] = useState<CustomerDetail | null>(null);
  const [custEdit, setCustEdit] = useState({ name: "", planTier: "free", greenCoins: 0, bonusRuns: 0 });
  const [custSaving, setCustSaving] = useState(false);

  const [adminList, setAdminList] = useState<AdminIdentity[]>([]);
  const [newAdmin, setNewAdmin] = useState({ name: "", email: "", password: "" });
  const [editingAdmin, setEditingAdmin] = useState<{ id: number; name: string; password: string } | null>(null);
  const [adminBusy, setAdminBusy] = useState(false);

  const [totpSetup, setTotpSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [copiedSecret, setCopiedSecret] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const cust = params.get("customer");
    if (cust) setSelectedCustId(cust);
  }, []);

  useEffect(() => {
    if (openProfileEditSignal > 0) {
      setEditingAdmin({ id: admin.id, name: admin.name, password: "" });
    }
  }, [openProfileEditSignal, admin.id, admin.name]);

  const activityLoadedRef = useRef(false);
  const customersLoadedRef = useRef(false);
  const overviewLoadedRef = useRef(false);

  const loadOverview = useCallback(async (silent = false) => {
    if (!overviewLoadedRef.current && !silent) setLoadingOverview(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        setOverview(await res.json());
        overviewLoadedRef.current = true;
      }
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const loadActivity = useCallback(async (silent = false) => {
    if (!activityLoadedRef.current && !silent) setLoadingActivity(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const params = new URLSearchParams({
        scope: activityScope,
        filter: activityFilter,
        dateMode: activityDateMode,
        tz,
        ...(activityDateMode === "custom" && activityCustomDate
          ? { date: activityCustomDate }
          : {}),
        ...(activityQuery.trim() ? { q: activityQuery.trim() } : {}),
      });
      const res = await fetch(`/api/admin/activity?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setActivity(data.events || []);
        setActivityTotalCount(
          typeof data.totalCount === "number" ? data.totalCount : (data.events || []).length
        );
        activityLoadedRef.current = true;
      }
    } finally {
      setLoadingActivity(false);
    }
  }, [activityCustomDate, activityDateMode, activityFilter, activityQuery, activityScope]);

  const loadCustomers = useCallback(async (silent = false) => {
    if (!customersLoadedRef.current && !silent) setLoadingCustomers(true);
    try {
      const params = new URLSearchParams({ q: custQuery, plan: custPlan, status: custStatus });
      const res = await fetch(`/api/admin/customers?${params.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCustomers(data.customers || []);
        customersLoadedRef.current = true;
      }
    } finally {
      setLoadingCustomers(false);
    }
  }, [custPlan, custQuery, custStatus]);

  const loadCustomerDetail = useCallback(async (id: string) => {
    setSelectedCustId(id);
    const res = await fetch(`/api/admin/customers/${encodeURIComponent(id)}`, { cache: "no-store" });
    if (res.ok) {
      const data = (await res.json()) as CustomerDetail;
      setCustDetail(data);
      setCustEdit({
        name: data.customer.name || "",
        planTier: data.customer.plan_tier || "free",
        greenCoins: Number(data.customer.green_coins || 0),
        bonusRuns: Number(data.customer.bonus_runs || 0),
      });
    }
  }, []);

  const loadAdmins = useCallback(async () => {
    const res = await fetch("/api/admin/admins", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setAdminList(data.admins || []);
      if (data.currentAdmin) {
        setAdmin((prev) => {
          const next = data.currentAdmin as AdminIdentity;
          if (
            prev &&
            prev.id === next.id &&
            prev.name === next.name &&
            prev.email === next.email &&
            prev.role === next.role &&
            prev.totpEnabled === next.totpEnabled &&
            prev.isActive === next.isActive
          ) {
            return prev;
          }
          return next;
        });
      }
    }
  }, [setAdmin]);

  useEffect(() => {
    setNotice(null);
  }, [tab]);

  useEffect(() => {
    if (tab === "overview") void loadOverview(overviewLoadedRef.current);
  }, [tab, loadOverview]);

  useEffect(() => {
    if (tab !== "activity") return;
    const t = setTimeout(() => {
      void loadActivity(activityLoadedRef.current);
    }, activityLoadedRef.current ? 180 : 0);
    return () => clearTimeout(t);
  }, [tab, loadActivity]);

  useEffect(() => {
    if (tab !== "customers") return;
    const t = setTimeout(() => {
      void loadCustomers(customersLoadedRef.current);
    }, customersLoadedRef.current ? 180 : 0);
    return () => clearTimeout(t);
  }, [tab, loadCustomers]);

  useEffect(() => {
    if (tab === "admins") void loadAdmins();
  }, [tab, loadAdmins]);

  useEffect(() => {
    if (tab === "customers" && selectedCustId && !custDetail) {
      void loadCustomerDetail(selectedCustId);
    }
  }, [tab, selectedCustId, custDetail, loadCustomerDetail]);

  useEffect(() => {
    const secs = Number(syncSeconds);
    if (tab !== "activity" || !secs || secs <= 0) return;
    const timer = setInterval(() => void loadActivity(true), secs * 1000);
    return () => clearInterval(timer);
  }, [tab, syncSeconds, loadActivity]);

  const handleEnrollAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newAdmin),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not add admin.");
      setNewAdmin({ name: "", email: "", password: "" });
      setNotice({ type: "ok", text: "New administrator enrolled." });
      await loadAdmins();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Enrollment failed." });
    } finally {
      setAdminBusy(false);
    }
  };

  const handleToggleAdminPause = async (target: AdminIdentity) => {
    setAdminBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: target.id, isActive: !target.isActive }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed.");
      setNotice({
        type: "ok",
        text: target.isActive ? `Paused ${target.email}.` : `Resumed ${target.email}.`,
      });
      await loadAdmins();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Update failed." });
    } finally {
      setAdminBusy(false);
    }
  };

  const handleSaveAdminEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAdmin) return;
    setAdminBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/admins", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingAdmin.id,
          name: editingAdmin.name,
          ...(editingAdmin.password ? { password: editingAdmin.password } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Edit failed.");
      setEditingAdmin(null);
      setNotice({ type: "ok", text: "Administrator updated." });
      await loadAdmins();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Edit failed." });
    } finally {
      setAdminBusy(false);
    }
  };

  const handleDeleteAdmin = async (target: AdminIdentity) => {
    setAdminBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/admins?id=${target.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Delete failed.");
      setNotice({ type: "ok", text: `Removed administrator ${target.email}.` });
      await loadAdmins();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Delete failed." });
    } finally {
      setAdminBusy(false);
    }
  };

  const handleCustomerAction = async (action: "block" | "unblock" | "update" | "delete") => {
    if (!selectedCustId) return;
    setCustSaving(true);
    setNotice(null);
    try {
      if (action === "delete") {
        const res = await fetch(`/api/admin/customers/${encodeURIComponent(selectedCustId)}`, {
          method: "DELETE",
        });
        if (!res.ok) throw new Error("Could not delete customer.");
        setSelectedCustId(null);
        setCustDetail(null);
        setNotice({ type: "ok", text: "Customer deleted permanently." });
        await loadCustomers();
        return;
      }
      const res = await fetch(`/api/admin/customers/${encodeURIComponent(selectedCustId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "update"
            ? { action: "update", ...custEdit }
            : { action, banReason: "Suspended by Prepress Administrator" }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed.");
      setNotice({
        type: "ok",
        text:
          action === "block"
            ? "Customer blocked and active sessions revoked."
            : action === "unblock"
              ? "Customer unblocked."
              : "Customer record saved.",
      });
      await loadCustomers();
      await loadCustomerDetail(selectedCustId);
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Action failed." });
    } finally {
      setCustSaving(false);
    }
  };

  const handleToggleAdmin2fa = async (next: boolean) => {
    setAdminBusy(true);
    setNotice(null);
    try {
      if (next) {
        const res = await fetch("/api/admin/2fa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "setup" }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not start 2FA setup.");
        setTotpSetup({ secret: data.secret, qrDataUrl: data.qrDataUrl });
        setTotpCode("");
      } else {
        const code = (window.prompt("Enter your 6-digit authenticator code to disable Admin 2FA:") || "")
          .replace(/\D/g, "")
          .slice(0, 6);
        if (code.length !== 6) {
          if (code.length > 0) {
            setNotice({ type: "err", text: "Enter a valid 6-digit authenticator code." });
          }
          return;
        }
        const res = await fetch("/api/admin/2fa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "disable", code }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Could not disable 2FA.");
        setTotpSetup(null);
        setNotice({ type: "ok", text: "Admin Two-Factor Authentication disabled." });
        await loadAdmins();
      }
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "2FA update failed." });
    } finally {
      setAdminBusy(false);
    }
  };

  const handleEnableAdmin2fa = async () => {
    setAdminBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enable", code: totpCode }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid 6-digit code.");
      setTotpSetup(null);
      setTotpCode("");
      setNotice({ type: "ok", text: "Admin Two-Factor Authentication enabled." });
      await loadAdmins();
    } catch (err) {
      setNotice({ type: "err", text: err instanceof Error ? err.message : "Could not enable 2FA." });
    } finally {
      setAdminBusy(false);
    }
  };

  const isSuperAdmin = admin.role === "super_admin";

  const mapLat = custDetail?.lastActivity?.latitude;
  const mapLon = custDetail?.lastActivity?.longitude;
  const hasCoords = typeof mapLat === "number" && typeof mapLon === "number";
  const osmEmbedUrl = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${mapLon! - 0.08}%2C${mapLat! - 0.05}%2C${mapLon! + 0.08}%2C${mapLat! + 0.05}&layer=mapnik&marker=${mapLat}%2C${mapLon}`
    : "";

  return (
    <div className="w-full space-y-6">
      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-2 ${
            notice.type === "ok"
              ? "bg-[#ecfdf3] border-[#bbf7d0] text-[#166534]"
              : "bg-[#fef2f2] border-[#fecaca] text-[#991b1b]"
          }`}
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            {notice.type === "ok" ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <AlertTriangle className="size-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {tab === "overview" && (
        <div className="space-y-6 w-full">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
                Analytics
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
                Platform Overview &amp; Visitor Analytics
              </h1>
              <p className="text-sm text-[#52685d] mt-1">
                Live metrics across registered accounts, anonymous visitors, and tool consumption.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setTab("admins")}
                className="h-10 rounded-xl gap-1.5 border-[#cde0ca] bg-white hover:border-[#ea580c] hover:text-[#ea580c] font-bold px-4"
              >
                <Shield className="size-4" />
                Manage Admins
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void loadOverview()}
                className="h-10 rounded-xl gap-1.5 border-[#cde0ca] bg-white font-bold px-4"
              >
                <RefreshCw className="size-4" />
                Refresh
              </Button>
            </div>
          </div>

          {!overview || loadingOverview ? (
            <div className="space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <div key={i} className="rounded-2xl bg-white border border-[#dce7d8] p-4 space-y-2.5">
                    <Shimmer className="h-3 w-24" />
                    <Shimmer className="h-7 w-16" />
                    <Shimmer className="h-3 w-32" />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4">
                  <Shimmer className="h-4 w-56" />
                  <Shimmer className="h-40 w-full rounded-xl" />
                </div>
                <div className="lg:col-span-4 rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-3">
                  <Shimmer className="h-4 w-40" />
                  {[0, 1, 2, 3, 4].map((j) => (
                    <Shimmer key={j} className="h-5 w-full" />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    label: "Total Users",
                    value: overview.kpis.totalUsers,
                    sub: `${overview.kpis.verifiedUsers} verified`,
                    icon: Users,
                    attention: false,
                    onClick: () => setTab("customers"),
                  },
                  {
                    label: "Paid Subscribers",
                    value: overview.kpis.proUsers + overview.kpis.businessUsers,
                    sub: `${overview.kpis.proUsers} Pro · ${overview.kpis.businessUsers} Business`,
                    icon: CreditCard,
                    attention: false,
                    onClick: () => setTab("customers"),
                  },
                  {
                    label: "Visitors Today",
                    value: overview.kpis.todayVisitors,
                    sub: `${overview.kpis.todayPageViews} page views`,
                    icon: Globe,
                    attention: false,
                    onClick: () => setTab("activity"),
                  },
                  {
                    label: "Visitors This Month",
                    value: overview.kpis.monthVisitors,
                    sub: `${overview.kpis.monthPageViews} page views`,
                    icon: BarChart3,
                    attention: false,
                    onClick: () => setTab("activity"),
                  },
                  {
                    label: "Checks Today",
                    value: overview.kpis.todayChecks,
                    sub: "Studio + all tools",
                    icon: Zap,
                    attention: false,
                    onClick: () => setTab("activity"),
                  },
                  {
                    label: "Quota Blocks (7d)",
                    value: overview.kpis.blockedAttempts7d,
                    sub: "Server anti-abuse",
                    icon: ShieldAlert,
                    attention: overview.kpis.blockedAttempts7d > 0,
                    onClick: () => setTab("activity"),
                  },
                  {
                    label: "Blocked Accounts",
                    value: overview.kpis.blockedUsers,
                    sub: "Suspended users",
                    icon: Ban,
                    attention: overview.kpis.blockedUsers > 0,
                    onClick: () => setTab("customers"),
                  },
                  {
                    label: "Coins in Wallets",
                    value: overview.kpis.coinsInCirculation,
                    sub: "Signed-in Green Coins",
                    icon: Coins,
                    attention: false,
                    onClick: () => setTab("customers"),
                  },
                ].map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.label}
                      type="button"
                      onClick={card.onClick}
                      className={`text-left rounded-2xl bg-white border p-4 sm:p-5 shadow-2xs transition-all hover:border-[#16a34a] cursor-pointer ${
                        card.attention ? "border-[#fdba74]" : "border-[#dce7d8]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#52685d]">
                        <span className="font-semibold truncate">{card.label}</span>
                        <span
                          className={`size-8 rounded-xl flex items-center justify-center shrink-0 ${
                            card.attention
                              ? "bg-[#fff5eb] text-[#ea580c]"
                              : "bg-[#ecfdf3] text-[#15803d]"
                          }`}
                        >
                          <Icon className="size-4" />
                        </span>
                      </div>
                      <div className="font-measure text-2xl font-extrabold text-[#1d352a] mt-2">
                        {card.value}
                      </div>
                      <div className="text-[11px] text-[#52685d] mt-1">{card.sub}</div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <OverviewTrafficChart series={overview.dailySeries} />

                <div className="lg:col-span-4 rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col gap-3 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
                      Top Countries (30 Days)
                    </h2>
                    <span className="font-measure text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f7faf5] border border-[#dce7d8] text-[#52685d]">
                      {overview.topCountries.length}
                    </span>
                  </div>
                  {overview.topCountries.length === 0 ? (
                    <p className="text-xs text-[#52685d]">No country breakdown yet.</p>
                  ) : (
                    <div className="max-h-[268px] overflow-y-auto space-y-1.5 text-xs [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                      {overview.topCountries.map((c) => (
                        <div key={c.country} className="flex items-center justify-between py-1.5 border-b border-[#f1f6ef] last:border-0 gap-2">
                          <span className="inline-flex items-center gap-2 font-semibold text-[#1d352a] min-w-0">
                            <CountryFlag code={c.country_code} name={c.country} />
                            <span className="truncate">{c.country}</span>
                          </span>
                          <span className="font-measure font-bold text-[#15803d] shrink-0">{c.visitors}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
                <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col gap-3 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
                      Most Used Tools (30d)
                    </h2>
                    <span className="font-measure text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f7faf5] border border-[#dce7d8] text-[#52685d]">
                      {overview.topTools.length}
                    </span>
                  </div>
                  {overview.topTools.length === 0 ? (
                    <p className="text-xs text-[#52685d]">No tool runs yet.</p>
                  ) : (
                    <div className="max-h-[210px] overflow-y-auto space-y-1.5 text-xs [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                      {overview.topTools.map((t) => (
                        <div key={t.tool} className="flex items-center justify-between py-1.5 border-b border-[#f1f6ef] last:border-0 gap-2">
                          <span className="font-semibold text-[#1d352a] truncate">{t.tool}</span>
                          <span className="font-measure text-[#52685d] shrink-0">
                            <strong className="text-[#1d352a]">{t.runs}</strong> ({t.guest_runs} guest)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col gap-3 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
                      Traffic Sources (30d)
                    </h2>
                    <span className="font-measure text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f7faf5] border border-[#dce7d8] text-[#52685d]">
                      {overview.topReferrers.length}
                    </span>
                  </div>
                  {overview.topReferrers.length === 0 ? (
                    <p className="text-xs text-[#52685d]">No referrer data yet.</p>
                  ) : (
                    <div className="max-h-[210px] overflow-y-auto space-y-1.5 text-xs [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                      {overview.topReferrers.map((r) => (
                        <div key={r.source} className="flex items-center justify-between py-1.5 border-b border-[#f1f6ef] last:border-0 gap-2">
                          <span className="font-semibold text-[#1d352a] truncate">{r.source}</span>
                          <span className="font-measure font-bold text-[#1d352a] shrink-0">{r.visitors}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-white border border-[#dce7d8] p-5 flex flex-col gap-3 shadow-2xs">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-extrabold text-[#1d352a]">
                      Device Breakdown (30d)
                    </h2>
                    <span className="font-measure text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#f7faf5] border border-[#dce7d8] text-[#52685d]">
                      {overview.deviceSplit.length}
                    </span>
                  </div>
                  {overview.deviceSplit.length === 0 ? (
                    <p className="text-xs text-[#52685d]">No device data yet.</p>
                  ) : (
                    <div className="max-h-[210px] overflow-y-auto space-y-1.5 text-xs [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                      {overview.deviceSplit.map((d) => (
                        <div key={d.device} className="flex items-center justify-between py-1.5 border-b border-[#f1f6ef] last:border-0 gap-2">
                          <span className="font-semibold text-[#1d352a] truncate">{d.device}</span>
                          <span className="font-measure font-bold text-[#ea580c] shrink-0">{d.visitors}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {tab === "activity" && (
        <div className="space-y-5 w-full">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
                Live Monitor
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
                Live Activity Feed
              </h1>
              <p className="text-sm text-[#52685d] mt-1">
                Monitor signed-in users and anonymous guests in real time, including tools used, IP, ISP, network, and VPN flags.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <AdminSelect
                ariaLabel="Auto sync interval"
                value={syncSeconds}
                onChange={setSyncSeconds}
                options={[
                  { value: "0", label: "Auto-sync: Off" },
                  { value: "5", label: "Auto-sync: 5s" },
                  { value: "10", label: "Auto-sync: 10s" },
                  { value: "15", label: "Auto-sync: 15s" },
                  { value: "30", label: "Auto-sync: 30s" },
                  { value: "60", label: "Auto-sync: 60s" },
                ]}
              />
              <Button variant="outline" size="sm" onClick={() => void loadActivity()} className="h-9 rounded-xl bg-white border-[#cde0ca] font-bold gap-1.5 px-3.5">
                <RefreshCw className="size-3.5" />
                Refresh
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDeleteActivityOpen(true)}
                className="h-9 rounded-xl bg-white border-[#fecaca] text-[#dc2626] hover:bg-[#fef2f2] hover:text-[#b91c1c] font-bold gap-1.5 px-3.5"
              >
                <Trash2 className="size-3.5" />
                Delete Activity
              </Button>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  placeholder="Search IP, ISP, network, user, tool, city, country, device..."
                  value={activityQuery}
                  onChange={(e) => setActivityQuery(e.target.value)}
                  className="w-full h-9 pl-10 pr-8 rounded-full bg-white border border-[#cde0ca] text-xs text-[#1d352a] outline-none focus:border-[#ea580c] focus:ring-2 focus:ring-[#ea580c]/15"
                />
                {activityQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setActivityQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#1d352a] cursor-pointer"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>

              {(["all", "guests", "signed_in"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setActivityScope(sc)}
                  className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                    activityScope === sc
                      ? "bg-[#ea580c] text-white"
                      : "bg-white border border-[#cde0ca] text-[#3d5448] hover:border-[#ea580c]"
                  }`}
                >
                  {sc === "all" ? "All Visitors" : sc === "guests" ? "Anonymous Guests" : "Signed-in Users"}
                </button>
              ))}

              <AdminSelect
                ariaLabel="Filter activity by event type"
                value={activityFilter}
                onChange={setActivityFilter}
                options={[
                  { value: "all", label: "All Events" },
                  { value: "studio_check", label: "Studio Check" },
                  { value: "tool_check", label: "Tool Check" },
                  { value: "quota_blocked", label: "Quota Blocked" },
                  { value: "coin_redeem", label: "Coin Redeem" },
                  { value: "signup", label: "Signup" },
                  { value: "login", label: "Login" },
                  { value: "admin_login", label: "Admin Login" },
                  { value: "page_view", label: "Tool / Studio View" },
                ]}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: "all", label: "All Dates" },
                    { id: "today", label: "Today" },
                    { id: "yesterday", label: "Yesterday" },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setActivityDateMode(preset.id);
                      setActivityCustomDate("");
                    }}
                    className={`h-9 px-3.5 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                      activityDateMode === preset.id
                        ? "bg-[#16a34a] text-white"
                        : "bg-white border border-[#cde0ca] text-[#3d5448] hover:border-[#16a34a]"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}

                <AdminDatePicker
                  value={activityDateMode === "custom" ? activityCustomDate : ""}
                  active={activityDateMode === "custom" && Boolean(activityCustomDate)}
                  placeholder="Pick Date"
                  onChange={(iso) => {
                    if (iso) {
                      setActivityCustomDate(iso);
                      setActivityDateMode("custom");
                    } else {
                      setActivityCustomDate("");
                      setActivityDateMode("all");
                    }
                  }}
                />
              </div>

              <span className="font-measure text-[11px] font-bold text-[#52685d] bg-white border border-[#dce7d8] rounded-full px-3 py-1">
                {activityTotalCount} {activityTotalCount === 1 ? "event" : "events"}
              </span>
            </div>
          </div>

          <DeleteActivityModal
            open={deleteActivityOpen}
            onClose={() => setDeleteActivityOpen(false)}
            onDeleted={(deletedCount, summaryLabel) => {
              setNotice({
                type: "ok",
                text:
                  deletedCount === 0
                    ? `No activity records were found for ${summaryLabel}.`
                    : `Cleared ${deletedCount} activity ${deletedCount === 1 ? "record" : "records"} from ${summaryLabel}.`,
              });
              void loadActivity();
              void loadOverview();
            }}
            onError={(msg) => setNotice({ type: "err", text: msg })}
          />

          <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#edf3eb] bg-[#f7faf5] text-[#52685d] uppercase text-[10px] tracking-wider">
                    <th className="py-3 px-4 font-bold">User / Guest</th>
                    <th className="py-3 px-4 font-bold">Event &amp; Tool</th>
                    <th className="py-3 px-4 font-bold">IP &amp; Network</th>
                    <th className="py-3 px-4 font-bold">Location &amp; Device</th>
                    <th className="py-3 px-4 font-bold">Time</th>
                    <th className="py-3 px-4 font-bold text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f6ef]">
                  {loadingActivity && activity.length === 0 ? (
                    [0, 1, 2, 3, 4].map((row) => (
                      <tr key={row}>
                        <td className="py-3.5 px-4"><Shimmer className="h-4 w-28" /></td>
                        <td className="py-3.5 px-4"><Shimmer className="h-4 w-32" /></td>
                        <td className="py-3.5 px-4"><Shimmer className="h-4 w-24" /></td>
                        <td className="py-3.5 px-4"><Shimmer className="h-4 w-36" /></td>
                        <td className="py-3.5 px-4"><Shimmer className="h-4 w-24" /></td>
                        <td className="py-3.5 px-4"><Shimmer className="h-4 w-20 ml-auto" /></td>
                      </tr>
                    ))
                  ) : activity.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#52685d]">
                        No activity events match the current filter.
                      </td>
                    </tr>
                  ) : (
                    activity.map((ev) => (
                      <tr key={ev.id} className="hover:bg-[#fafcf8] transition-colors">
                        <td className="py-3 px-4">
                          {ev.admin_id ? (
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-[#1d352a]">
                                  {ev.admin_name || "Administrator"}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    ev.admin_role === "super_admin"
                                      ? "bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]"
                                      : "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                                  }`}
                                >
                                  {ev.admin_role === "super_admin" ? (
                                    <Gem className="size-2.5 shrink-0" />
                                  ) : (
                                    <ShieldCheck className="size-2.5 shrink-0" />
                                  )}
                                  <span>{ev.admin_role === "super_admin" ? "Super Admin" : "Admin"}</span>
                                </span>
                              </div>
                              {ev.email && (
                                <div className="text-[11px] text-[#52685d]">{ev.email}</div>
                              )}
                            </div>
                          ) : ev.user_id ? (
                            <button
                              type="button"
                              onClick={() => {
                                setTab("customers");
                                void loadCustomerDetail(ev.user_id!);
                              }}
                              className="text-left hover:underline cursor-pointer"
                            >
                              <div className="font-bold text-[#1d352a]">{ev.user_name || ev.email}</div>
                              <div className="text-[11px] text-[#52685d]">{ev.email}</div>
                            </button>
                          ) : (
                            <div>
                              <span className="inline-block px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#475569] text-[10px] font-bold">
                                Guest
                              </span>
                              <div className="font-measure text-[10px] text-[#64748b] mt-0.5">
                                {ev.device_hash ? `fp:${ev.device_hash.slice(0, 10)}` : ev.visitor_id?.slice(0, 10) || "anonymous"}
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ev.event_type === "quota_blocked"
                                ? "bg-[#fef2f2] text-[#dc2626]"
                                : ev.event_type === "studio_check" || ev.event_type === "tool_check"
                                  ? "bg-[#ecfdf3] text-[#15803d]"
                                  : "bg-[#fff5eb] text-[#9a3412]"
                            }`}
                          >
                            {ev.event_type}
                          </span>
                          <div className="font-measure text-[11px] text-[#1d352a] mt-0.5">
                            {ev.tool_slug || ev.path || "/"}
                            {ev.file_kind ? ` (${ev.file_kind})` : ""}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-measure font-semibold text-[#1d352a]">
                            {ev.ipv4 || ev.ipv6 || "Local"}
                          </div>
                          <div className="text-[11px] text-[#52685d] truncate max-w-[200px]">
                            {ev.isp || ev.org || "Direct"}
                            {ev.org && ev.isp && ev.org !== ev.isp ? ` · ${ev.org}` : ""}
                          </div>
                          {(ev.is_vpn || ev.is_proxy || ev.is_tor) && (
                            <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-[#fff5eb] text-[#9a3412] text-[10px] font-bold">
                              <ShieldAlert className="size-3" />
                              {[ev.is_vpn && "VPN", ev.is_proxy && "Proxy", ev.is_tor && "Tor"]
                                .filter(Boolean)
                                .join(" / ")}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#1d352a] inline-flex items-center gap-1.5">
                            <CountryFlag code={ev.country_code} name={ev.country} className="w-4 h-3 rounded-[2px] shrink-0" />
                            <span>{[ev.city, ev.country].filter(Boolean).join(", ") || "Unknown"}</span>
                          </div>
                          <div className="text-[11px] text-[#52685d]">{ev.device_label || "Browser"}</div>
                        </td>
                        <td className="py-3 px-4 text-[#52685d] whitespace-nowrap">
                          {fmtLocal(ev.created_at)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <Link
                            href={`/admin/activity/${ev.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-[#fff5eb] hover:bg-[#ea580c] text-[#9a3412] hover:text-white border border-[#fdba74] px-3 py-1 text-[11px] font-bold transition-colors"
                          >
                            <span>View Detail</span>
                            <ChevronRight className="size-3" />
                          </Link>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "customers" && (
        <div className="space-y-5 w-full">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
                Operations
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
                Customers
              </h1>
              <p className="text-sm text-[#52685d] mt-1">
                Inspect registered accounts, IP intelligence, OpenStreetMap location, Green Coins, and account status.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadCustomers()} className="h-10 rounded-xl bg-white border-[#cde0ca] font-bold gap-1.5 px-4">
              <RefreshCw className="size-4" />
              Refresh
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="size-4 text-[#64748b] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                placeholder="Search by name or email..."
                value={custQuery}
                onChange={(e) => setCustQuery(e.target.value)}
                className="w-full h-9 pl-10 pr-4 rounded-full bg-white border border-[#cde0ca] text-xs outline-none focus:border-[#ea580c]"
              />
            </div>
            <AdminSelect
              ariaLabel="Filter customers by plan"
              value={custPlan}
              onChange={setCustPlan}
              options={[
                { value: "all", label: "All Plans" },
                { value: "free", label: "Starter" },
                { value: "pro", label: "Pro" },
                { value: "business", label: "Business" },
              ]}
            />
            <AdminSelect
              ariaLabel="Filter customers by status"
              value={custStatus}
              onChange={setCustStatus}
              options={[
                { value: "all", label: "All Status" },
                { value: "active", label: "Active" },
                { value: "blocked", label: "Blocked" },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div
              className={`${
                custDetail ? "xl:col-span-6" : "xl:col-span-12"
              } rounded-2xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs`}
            >
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#edf3eb] bg-[#f7faf5] text-[#52685d] uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-4 font-bold">Customer</th>
                      <th className="py-3 px-3 font-bold">Plan</th>
                      <th className="py-3 px-3 font-bold">Coins</th>
                      <th className="py-3 px-3 font-bold">Last Location</th>
                      <th className="py-3 px-4 font-bold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#f1f6ef]">
                    {loadingCustomers && customers.length === 0 ? (
                      [0, 1, 2, 3, 4].map((row) => (
                        <tr key={row}>
                          <td className="py-3.5 px-4"><Shimmer className="h-4 w-36" /></td>
                          <td className="py-3.5 px-3"><Shimmer className="h-4 w-16" /></td>
                          <td className="py-3.5 px-3"><Shimmer className="h-4 w-12" /></td>
                          <td className="py-3.5 px-3"><Shimmer className="h-4 w-28" /></td>
                          <td className="py-3.5 px-4"><Shimmer className="h-4 w-16 rounded-full" /></td>
                        </tr>
                      ))
                    ) : customers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center">
                          <div className="mx-auto size-11 rounded-2xl bg-[#ecfdf3] text-[#15803d] flex items-center justify-center mb-2.5">
                            <Users className="size-5" />
                          </div>
                          <div className="text-sm font-bold text-[#1d352a]">No customers found</div>
                          <p className="text-xs text-[#52685d] mt-0.5">Registered accounts appear here once users sign up.</p>
                        </td>
                      </tr>
                    ) : (
                      customers.map((c) => {
                        const upperName = (c.name || c.email).toUpperCase();
                        return (
                          <tr
                            key={c.id}
                            onClick={() => void loadCustomerDetail(c.id)}
                            className={`cursor-pointer transition-colors ${
                              selectedCustId === c.id ? "bg-[#fff7ed]" : "hover:bg-[#f7faf5]"
                            }`}
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <span className="size-9 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                                  {upperName.charAt(0)}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-bold text-[#1d352a] truncate">{upperName}</div>
                                  <div className="text-[11px] text-[#52685d] truncate">{c.email}</div>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 font-measure font-bold uppercase text-[11px]">
                              {c.plan_tier}
                            </td>
                            <td className="py-3 px-3 font-measure font-bold text-[#15803d]">
                              {c.green_coins}
                            </td>
                            <td className="py-3 px-3 text-[11px] text-[#52685d]">
                              <span className="inline-flex items-center gap-1.5">
                                <CountryFlag code={c.country_code} name={c.country} className="w-4 h-3 rounded-[2px] shrink-0" />
                                <span>{[c.city, c.country].filter(Boolean).join(", ") || c.ipv4 || c.ipv6 || "Unknown"}</span>
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                                    c.banned
                                      ? "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]"
                                      : "bg-[#ecfdf3] text-[#15803d] border-[#bbf7d0]"
                                  }`}
                                >
                                  {c.banned ? <Ban className="size-3" /> : <BadgeCheck className="size-3" />}
                                  <span>{c.banned ? "Blocked" : "Active"}</span>
                                </span>
                                <ChevronRight className="size-4 text-[#94a3b8] shrink-0" />
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {custDetail && (
              <div className="xl:col-span-6 rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-5 shadow-2xs">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#edf3eb]">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-display text-lg font-extrabold text-[#1d352a]">
                        {custDetail.customer.name}
                      </h2>
                      {custDetail.customer.banned && (
                        <span className="px-2 py-0.5 rounded-full bg-[#fef2f2] text-[#dc2626] text-[10px] font-bold">
                          Blocked
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#52685d]">
                      {custDetail.customer.email} · Joined {fmtLocal(custDetail.customer.created_at)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustId(null);
                      setCustDetail(null);
                    }}
                    className="size-8 rounded-lg bg-[#f1f5f9] flex items-center justify-center text-[#475569] cursor-pointer"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {custDetail.customer.banned ? (
                    <Button
                      size="sm"
                      disabled={custSaving}
                      onClick={() => void handleCustomerAction("unblock")}
                      className="rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white font-bold gap-1.5"
                    >
                      <UserCheck className="size-3.5" />
                      Unblock Customer
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={custSaving}
                      onClick={() => void handleCustomerAction("block")}
                      className="rounded-full border-[#fdba74] text-[#9a3412] hover:bg-[#fff5eb] font-bold gap-1.5"
                    >
                      <Ban className="size-3.5" />
                      Block Customer
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={custSaving}
                    onClick={() => void handleCustomerAction("delete")}
                    className="rounded-full border-[#fecaca] text-[#dc2626] hover:bg-[#fef2f2] font-bold gap-1.5"
                  >
                    <Trash2 className="size-3.5" />
                    Delete
                  </Button>
                </div>

                <div className="rounded-xl bg-[#f7faf5] border border-[#dce7d8] p-4 space-y-3 text-xs">
                  <div className="font-bold text-[#1d352a]">Edit Plan &amp; Wallet</div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[10px] font-semibold text-[#52685d] block mb-1">Name</label>
                      <input
                        value={custEdit.name}
                        onChange={(e) => setCustEdit((s) => ({ ...s, name: e.target.value }))}
                        className="w-full h-9 rounded-lg border border-[#cde0ca] bg-white px-2.5"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-[#52685d] block mb-1">Plan Tier</label>
                      <AdminSelect
                        variant="field"
                        ariaLabel="Customer plan tier"
                        value={custEdit.planTier}
                        onChange={(val) => setCustEdit((s) => ({ ...s, planTier: val }))}
                        options={[
                          { value: "free", label: "Starter (Free)" },
                          { value: "pro", label: "Pro" },
                          { value: "business", label: "Business" },
                        ]}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-[#52685d] block mb-1">Green Coins</label>
                      <input
                        type="number"
                        min={0}
                        value={custEdit.greenCoins}
                        onChange={(e) =>
                          setCustEdit((s) => ({ ...s, greenCoins: Number(e.target.value) || 0 }))
                        }
                        className="w-full h-9 rounded-lg border border-[#cde0ca] bg-white px-2.5 font-measure font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-[#52685d] block mb-1">Bonus Checks</label>
                      <input
                        type="number"
                        min={0}
                        value={custEdit.bonusRuns}
                        onChange={(e) =>
                          setCustEdit((s) => ({ ...s, bonusRuns: Number(e.target.value) || 0 }))
                        }
                        className="w-full h-9 rounded-lg border border-[#cde0ca] bg-white px-2.5 font-measure font-bold"
                      />
                    </div>
                  </div>
                  <Button
                    size="sm"
                    disabled={custSaving}
                    onClick={() => void handleCustomerAction("update")}
                    className="rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-5"
                  >
                    Save Customer Changes
                  </Button>
                </div>

                <div className="rounded-xl border border-[#dce7d8] p-4 space-y-2 text-xs">
                  <div className="font-bold text-[#1d352a] flex items-center gap-1.5">
                    <Wifi className="size-3.5 text-[#ea580c]" />
                    Latest Session, Device &amp; OpenStreetMap Location
                  </div>
                  {custDetail.lastActivity ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <span className="text-[#52685d]">IPv4:</span>{" "}
                          <strong className="font-measure">{custDetail.lastActivity.ipv4 || "—"}</strong>
                        </div>
                        <div>
                          <span className="text-[#52685d]">Device:</span>{" "}
                          <strong>{custDetail.lastActivity.device_label || "—"}</strong>
                        </div>
                        <div>
                          <span className="text-[#52685d]">ISP:</span>{" "}
                          <strong>{custDetail.lastActivity.isp || "—"}</strong>
                        </div>
                        <div>
                          <span className="text-[#52685d]">Timezone:</span>{" "}
                          <strong className="font-measure">{custDetail.lastActivity.timezone_id || custDetail.customer.timezone}</strong>
                        </div>
                        <div className="col-span-2 flex items-center gap-1.5">
                          <span className="text-[#52685d]">Location:</span>
                          <CountryFlag
                            code={custDetail.lastActivity.country_code}
                            name={custDetail.lastActivity.country}
                            className="w-4 h-3 rounded-[2px] shrink-0"
                          />
                          <strong>
                            {[
                              custDetail.lastActivity.city,
                              custDetail.lastActivity.region,
                              custDetail.lastActivity.country,
                            ]
                              .filter(Boolean)
                              .join(", ") || "Unknown"}
                          </strong>
                        </div>
                      </div>

                      {(custDetail.lastActivity.is_vpn ||
                        custDetail.lastActivity.is_proxy ||
                        custDetail.lastActivity.is_tor) && (
                        <div className="rounded-lg bg-[#fff5eb] border border-[#fdba74] px-3 py-2 text-[11px] font-bold text-[#9a3412] flex items-center gap-1.5">
                          <ShieldAlert className="size-3.5 shrink-0" />
                          <span>
                            {[
                              custDetail.lastActivity.is_vpn && `VPN (${custDetail.lastActivity.vpn_service || "Detected"})`,
                              custDetail.lastActivity.is_proxy && "Proxy",
                              custDetail.lastActivity.is_tor && "Tor",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </div>
                      )}

                      {hasCoords && (
                        <div className="space-y-1.5 pt-1">
                          <div className="rounded-xl overflow-hidden border border-[#dce7d8]">
                            <iframe
                              title="Customer OpenStreetMap location"
                              src={osmEmbedUrl}
                              className="w-full h-48 block"
                              loading="lazy"
                            />
                          </div>
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${mapLat}&mlon=${mapLon}#map=12/${mapLat}/${mapLon}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#ea580c] hover:underline"
                          >
                            <MapPin className="size-3" />
                            Open larger OpenStreetMap
                            <ExternalLink className="size-3" />
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-[#52685d]">No IP or session activity recorded yet.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "subscriptions" && <SubscriptionsPanel />}

      {tab === "promo" && <PromoCodesPanel />}

      {tab === "payments" && <PaymentGatewaysPanel />}

      {tab === "website" && <ManageWebsitePanel />}

      {tab === "legal" && <LegalCmsPanel />}

      {tab === "support" && (
        <SupportPanel onNotify={setNotice} onOpenCountChange={setOpenSupportCount} />
      )}

      {tab === "admins" && (
        <div className="space-y-6 w-full">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#15803d] mb-0.5">
                Administration
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-[#1d352a]">
                Administrators &amp; 2FA Security
              </h1>
              <p className="text-sm text-[#52685d] mt-1">
                Manage administrator roles and toggle authenticator-app Two-Factor Authentication directly from your profile row.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTab("overview")}
              className="h-10 rounded-xl bg-white border-[#cde0ca] font-bold gap-1.5 px-4"
            >
              <ArrowLeft className="size-4" />
              Back to Overview
            </Button>
          </div>

          {isSuperAdmin && (
            <form
              onSubmit={handleEnrollAdmin}
              className="rounded-2xl bg-white border border-[#dce7d8] p-5 space-y-4 shadow-2xs"
            >
              <div className="font-display text-sm font-extrabold text-[#1d352a] inline-flex items-center gap-2">
                <Plus className="size-4 text-[#ea580c]" />
                Enroll New Administrator
              </div>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <input
                  required
                  placeholder="Full name"
                  value={newAdmin.name}
                  onChange={(e) => setNewAdmin((s) => ({ ...s, name: e.target.value }))}
                  className="h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3"
                />
                <input
                  type="email"
                  required
                  placeholder="admin@tryprepress.xyz"
                  value={newAdmin.email}
                  onChange={(e) => setNewAdmin((s) => ({ ...s, email: e.target.value }))}
                  className="h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3"
                />
                <input
                  type="password"
                  required
                  minLength={8}
                  placeholder="Password (min 8 chars)"
                  value={newAdmin.password}
                  onChange={(e) => setNewAdmin((s) => ({ ...s, password: e.target.value }))}
                  className="h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3"
                />
                <Button
                  type="submit"
                  disabled={adminBusy}
                  className="h-10 rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white font-bold"
                >
                  Add Admin
                </Button>
              </div>
            </form>
          )}

          <div className="rounded-2xl bg-white border border-[#dce7d8] overflow-hidden shadow-2xs">
            <div className="divide-y divide-[#edf3eb]">
              {adminList.map((row) => {
                const isSelf = row.id === admin.id;
                const isRowSuper = row.role === "super_admin";
                const canManageRow = isSuperAdmin && !isSelf && !isRowSuper;
                return (
                  <div key={row.id} className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-sm text-[#1d352a]">{row.name}</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            isRowSuper
                              ? "bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]"
                              : "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                          }`}
                        >
                          {isRowSuper ? (
                            <Gem className="size-3 shrink-0" />
                          ) : (
                            <ShieldCheck className="size-3 shrink-0" />
                          )}
                          <span>{isRowSuper ? "Super Admin" : "Admin"}</span>
                        </span>
                        {isSelf && (
                          <span className="px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#334155] text-[10px] font-bold">
                            You
                          </span>
                        )}
                        {!row.isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-[#fef2f2] text-[#dc2626] text-[10px] font-bold">
                            Paused
                          </span>
                        )}
                        {!isSelf && row.totpEnabled && (
                          <span className="px-2 py-0.5 rounded-full bg-[#ecfdf3] text-[#15803d] text-[10px] font-bold">
                            2FA On
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#52685d]">
                        {row.email} · Last login: {fmtLocal(row.lastLoginAt)}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      {isSelf && (
                        <label className="inline-flex items-center gap-2 rounded-full bg-[#f7faf5] border border-[#cde0ca] px-3 py-1 text-[11px] font-bold text-[#1d352a] cursor-pointer">
                          <KeyRound className="size-3.5 text-[#ea580c]" />
                          <span>2FA</span>
                          <Switch
                            size="sm"
                            checked={admin.totpEnabled}
                            disabled={adminBusy}
                            onCheckedChange={(v) => void handleToggleAdmin2fa(v)}
                          />
                        </label>
                      )}
                      {(isSelf || canManageRow) && (
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            setEditingAdmin({ id: row.id, name: row.name, password: "" })
                          }
                          className="rounded-full gap-1"
                        >
                          <Pencil className="size-3" />
                          Edit
                        </Button>
                      )}
                      {canManageRow && (
                        <>
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={adminBusy}
                            onClick={() => void handleToggleAdminPause(row)}
                            className="rounded-full gap-1"
                          >
                            {row.isActive ? <Pause className="size-3" /> : <Play className="size-3" />}
                            {row.isActive ? "Pause" : "Resume"}
                          </Button>
                          <Button
                            size="xs"
                            variant="outline"
                            disabled={adminBusy}
                            onClick={() => void handleDeleteAdmin(row)}
                            className="rounded-full border-[#fecaca] text-[#dc2626] hover:bg-[#fef2f2] gap-1"
                          >
                            <Trash2 className="size-3" />
                            Delete
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {totpSetup && !admin.totpEnabled && (
            <div className="rounded-2xl bg-white border border-[#fdba74] p-5 space-y-3 shadow-sm max-w-lg">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-display font-extrabold text-[#1d352a] inline-flex items-center gap-2">
                  <Smartphone className="size-4 text-[#ea580c]" />
                  <span>Finish Two-Factor Setup (Authenticator App)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setTotpSetup(null)}
                  className="text-[#52685d] hover:text-[#1d352a] cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
              <p className="text-xs text-[#52685d]">
                Scan this QR code in Google Authenticator, Authy, or 1Password and enter the 6-digit code below.
              </p>
              <div className="flex justify-center bg-[#f7faf5] rounded-xl border border-[#dce7d8] p-3 w-fit">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={totpSetup.qrDataUrl} alt="Admin 2FA QR code" className="w-40 h-40" />
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 rounded-lg bg-[#f7faf5] border border-[#dce7d8] px-3 py-2 text-xs font-measure break-all">
                  {totpSetup.secret}
                </code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(totpSetup.secret);
                    setCopiedSecret(true);
                    setTimeout(() => setCopiedSecret(false), 1400);
                  }}
                  className="size-9 rounded-lg border border-[#dce7d8] bg-white flex items-center justify-center text-[#52685d] hover:text-[#ea580c] cursor-pointer"
                >
                  {copiedSecret ? <Check className="size-4 text-[#16a34a]" /> : <Copy className="size-4" />}
                </button>
              </div>
              <div className="flex gap-2">
                <input
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="6-digit code"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="w-40 h-10 rounded-xl border border-[#cde0ca] bg-[#f7faf5] px-3 font-measure text-sm font-bold tracking-widest"
                />
                <Button
                  disabled={adminBusy || totpCode.length !== 6}
                  onClick={() => void handleEnableAdmin2fa()}
                  className="rounded-xl bg-[#ea580c] hover:bg-[#f97316] text-white font-bold px-5"
                >
                  Confirm &amp; Enable
                </Button>
              </div>
            </div>
          )}

          {editingAdmin && (
            <form
              onSubmit={handleSaveAdminEdit}
              className="rounded-2xl bg-white border border-[#fdba74] p-5 space-y-3 shadow-sm max-w-lg"
            >
              <div className="font-display text-sm font-extrabold text-[#1d352a]">
                Edit Administrator
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <input
                  required
                  placeholder="Display name"
                  value={editingAdmin.name}
                  onChange={(e) =>
                    setEditingAdmin((s) => (s ? { ...s, name: e.target.value } : null))
                  }
                  className="h-9 rounded-xl border border-[#cde0ca] px-3"
                />
                <input
                  type="password"
                  minLength={8}
                  placeholder="New password (optional)"
                  value={editingAdmin.password}
                  onChange={(e) =>
                    setEditingAdmin((s) => (s ? { ...s, password: e.target.value } : null))
                  }
                  className="h-9 rounded-xl border border-[#cde0ca] px-3"
                />
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" type="submit" disabled={adminBusy} className="rounded-full bg-[#16a34a] text-white font-bold">
                  Save Changes
                </Button>
                <Button size="sm" type="button" variant="outline" onClick={() => setEditingAdmin(null)} className="rounded-full">
                  Cancel
                </Button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
