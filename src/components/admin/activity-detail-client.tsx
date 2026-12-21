"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Cpu,
  ExternalLink,
  FileText,
  Fingerprint,
  Gem,
  Globe,
  Hash,
  Link2,
  Loader2,
  MapPin,
  Monitor,
  Network,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
  Wifi,
  Wrench,
} from "lucide-react";
import { CountryFlag } from "@/components/ui/country-flag";

interface ActivityDetailRecord {
  id: number;
  user_id: string | null;
  email: string | null;
  user_name: string | null;
  user_plan: string | null;
  user_banned: boolean | null;
  user_coins: number | null;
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
  continent: string | null;
  country: string | null;
  country_code: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  postal: string | null;
  flag_emoji: string | null;
  isp: string | null;
  org: string | null;
  timezone_id: string | null;
  is_vpn: boolean;
  vpn_service: string | null;
  is_proxy: boolean;
  is_tor: boolean;
  is_datacenter: boolean;
  is_mobile: boolean;
  user_agent: string | null;
  device_label: string | null;
  path: string | null;
  referrer: string | null;
  created_at: string;
}

interface RelatedEvent {
  id: number;
  event_type: string;
  tool_slug: string | null;
  file_kind: string | null;
  path: string | null;
  ipv4: string | null;
  ipv6: string | null;
  country: string | null;
  country_code: string | null;
  city: string | null;
  created_at: string;
}

function fmtLocal(iso?: string | null): string {
  if (!iso) return "Unknown";
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return String(iso);
  }
}

function parseUaParts(ua?: string | null) {
  if (!ua) return { device: "Unknown", os: "Unknown", browser: "Unknown" };
  const os = /iPhone/.test(ua)
    ? "iPhone (iOS)"
    : /iPad/.test(ua)
      ? "iPad (iPadOS)"
      : /Android/.test(ua)
        ? "Android"
        : /Windows/.test(ua)
          ? "Windows"
          : /Mac OS X|Macintosh/.test(ua)
            ? "macOS"
            : /Linux/.test(ua)
              ? "Linux"
              : "Unknown";
  const browser = /Edg\//.test(ua)
    ? "Microsoft Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /SamsungBrowser/.test(ua)
        ? "Samsung Internet"
        : /Chrome\//.test(ua)
          ? "Google Chrome"
          : /Firefox\//.test(ua)
            ? "Mozilla Firefox"
            : /Safari\//.test(ua)
              ? "Safari"
              : "Unknown";
  const device = /iPad|Tablet/i.test(ua)
    ? "Tablet"
    : /Mobile|Android|iPhone|iPod/i.test(ua)
      ? "Mobile"
      : "Desktop";
  return { device, os, browser };
}

function CopyableValue({ value, mono }: { value: string; mono?: boolean }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      title="Copy to clipboard"
      className="group inline-flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
    >
      <span
        className={`text-[13px] font-semibold text-[#1d352a] break-all ${
          mono ? "font-measure" : ""
        }`}
      >
        {value}
      </span>
      {copied ? (
        <Check className="size-3.5 text-[#16a34a] shrink-0" />
      ) : (
        <Copy className="size-3.5 text-[#94a3b8] group-hover:text-[#ea580c] shrink-0" />
      )}
    </button>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
  copyable,
  mono,
}: {
  icon: typeof Globe;
  label: string;
  value?: string | null;
  copyable?: boolean;
  mono?: boolean;
}) {
  if (!value || !String(value).trim()) return null;
  return (
    <div className="flex items-start gap-3 px-5 py-3">
      <Icon className="size-4 text-[#ea580c] shrink-0 mt-0.5" />
      <span className="text-xs text-[#52685d] w-32 shrink-0">{label}</span>
      <div className="min-w-0 flex-1">
        {copyable ? (
          <CopyableValue value={String(value)} mono={mono} />
        ) : (
          <span
            className={`text-[13px] font-semibold text-[#1d352a] break-words ${
              mono ? "font-measure" : ""
            }`}
          >
            {value}
          </span>
        )}
      </div>
    </div>
  );
}

function DetailCard({
  title,
  badge,
  children,
}: {
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl bg-white border border-[#dce7d8] shadow-2xs overflow-hidden">
      <div className="px-5 py-3.5 border-b border-[#edf3eb] flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-extrabold text-[#1d352a]">{title}</h2>
        {badge}
      </div>
      {children}
    </div>
  );
}

export default function AdminActivityDetailClient() {
  const params = useParams();
  const id = String(params.id || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<ActivityDetailRecord | null>(null);
  const [related, setRelated] = useState<RelatedEvent[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/activity/${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not load activity details.");
        return;
      }
      setRecord(data.activity);
      setRelated(data.relatedEvents || []);
    } catch {
      setError("Failed to connect to the server.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const ua = parseUaParts(record?.user_agent);
  const hasCoords =
    typeof record?.latitude === "number" &&
    typeof record?.longitude === "number" &&
    Number.isFinite(record.latitude) &&
    Number.isFinite(record.longitude);
  const lat = record?.latitude ?? 0;
  const lon = record?.longitude ?? 0;
  const osmEmbedUrl = hasCoords
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${lon - 0.08}%2C${lat - 0.05}%2C${lon + 0.08}%2C${lat + 0.05}&layer=mapnik&marker=${lat}%2C${lon}`
    : "";
  const risky = Boolean(record?.is_vpn || record?.is_proxy || record?.is_tor);
  const preferredIp = record?.ipv4 || record?.ipv6 || "Unavailable";
  const placeLine = [record?.city, record?.region, record?.country].filter(Boolean).join(", ");

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin?tab=activity"
            className="inline-flex items-center gap-1.5 rounded-full bg-white hover:bg-[#ecfdf3] border border-[#cde0ca] px-3.5 py-1.5 text-xs font-bold text-[#1d352a] transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Live Activity</span>
          </Link>
          <span className="text-xs text-[#94a3b8]">/</span>
          <span className="font-measure text-xs font-bold text-[#52685d]">Event #{id}</span>
        </div>
      </div>

      {loading ? (
        <div className="min-h-[360px] flex flex-col items-center justify-center gap-3 text-[#52685d]">
          <Loader2 className="size-7 animate-spin text-[#ea580c]" />
          <span className="text-xs font-semibold">Loading activity details</span>
        </div>
      ) : error || !record ? (
        <div className="rounded-2xl bg-white border border-[#dce7d8] p-12 text-center space-y-4">
          <p className="font-display text-xl font-extrabold text-[#1d352a]">
            {error || "Activity event not found"}
          </p>
          <Link
            href="/admin?tab=activity"
            className="inline-flex items-center gap-2 rounded-full bg-[#ea580c] hover:bg-[#f97316] text-white text-sm font-bold px-6 py-2.5"
          >
            Return to Live Activity
          </Link>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-white border border-[#dce7d8] p-6 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="size-12 rounded-2xl bg-[#fff5eb] border border-[#fdba74] flex items-center justify-center shrink-0">
                <Activity className="size-6 text-[#ea580c]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#1d352a]">
                    {record.admin_id
                      ? record.admin_name || "Administrator"
                      : record.user_id
                        ? record.user_name || record.email
                        : "Anonymous Guest Visitor"}
                  </h1>
                  {record.admin_id && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        record.admin_role === "super_admin"
                          ? "bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]"
                          : "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                      }`}
                    >
                      {record.admin_role === "super_admin" ? (
                        <Gem className="size-3 shrink-0" />
                      ) : (
                        <ShieldCheck className="size-3 shrink-0" />
                      )}
                      <span>{record.admin_role === "super_admin" ? "Super Admin" : "Admin"}</span>
                    </span>
                  )}
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                      record.event_type === "quota_blocked"
                        ? "bg-[#fef2f2] text-[#dc2626]"
                        : record.event_type === "studio_check" || record.event_type === "tool_check"
                          ? "bg-[#ecfdf3] text-[#15803d]"
                          : "bg-[#fff5eb] text-[#9a3412]"
                    }`}
                  >
                    {record.event_type}
                  </span>
                  {!record.user_id && !record.admin_id && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#f1f5f9] text-[#475569] text-[11px] font-bold">
                      Not Signed In
                    </span>
                  )}
                </div>
                {(record.admin_id || record.user_id) && record.email && (
                  <div className="text-xs font-medium text-[#52685d] mt-0.5">
                    {record.email}
                  </div>
                )}
                <div className="text-xs text-[#52685d] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1.5 font-measure font-semibold text-[#1d352a]">
                    <CountryFlag code={record.country_code} name={record.country} />
                    <span>{preferredIp}</span>
                  </span>
                  {placeLine && <span>{placeLine}</span>}
                  <span>{fmtLocal(record.created_at)}</span>
                </div>
              </div>
            </div>

            {record.user_id && (
              <Link
                href={`/admin?tab=customers&customer=${encodeURIComponent(record.user_id)}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold px-5 py-2.5 transition-colors shrink-0"
              >
                <User className="size-3.5" />
                <span>Open Customer Profile</span>
              </Link>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="space-y-6">
              <DetailCard
                title="Network & IP Intelligence"
                badge={
                  risky ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fff5eb] border border-[#fdba74] text-[#9a3412] text-[10px] font-bold">
                      <ShieldAlert className="size-3" />
                      {[record.is_vpn && "VPN", record.is_proxy && "Proxy", record.is_tor && "Tor"]
                        .filter(Boolean)
                        .join(" / ")}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d] text-[10px] font-bold">
                      <ShieldCheck className="size-3" />
                      Standard Connection
                    </span>
                  )
                }
              >
                <div className="divide-y divide-[#f1f6ef]">
                  <DetailRow icon={Wifi} label="IPv4 Address" value={record.ipv4} copyable mono />
                  <DetailRow icon={Wifi} label="IPv6 Address" value={record.ipv6} copyable mono />
                  <DetailRow icon={Globe} label="ISP" value={record.isp} />
                  <DetailRow icon={Network} label="Network / Org" value={record.org} />
                  <DetailRow icon={Clock} label="IP Timezone" value={record.timezone_id} mono />
                  <div className="flex items-center gap-2 flex-wrap px-5 py-3">
                    <span className="text-xs text-[#52685d] w-32 shrink-0">Network Flags</span>
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          record.is_vpn
                            ? "bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]"
                            : "bg-[#f1f5f9] text-[#64748b]"
                        }`}
                      >
                        VPN: {record.is_vpn ? record.vpn_service || "Yes" : "No"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          record.is_proxy
                            ? "bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]"
                            : "bg-[#f1f5f9] text-[#64748b]"
                        }`}
                      >
                        Proxy: {record.is_proxy ? "Yes" : "No"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          record.is_tor
                            ? "bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]"
                            : "bg-[#f1f5f9] text-[#64748b]"
                        }`}
                      >
                        Tor: {record.is_tor ? "Yes" : "No"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          record.is_datacenter
                            ? "bg-[#fff5eb] text-[#9a3412] border border-[#fdba74]"
                            : "bg-[#f1f5f9] text-[#64748b]"
                        }`}
                      >
                        Datacenter: {record.is_datacenter ? "Yes" : "No"}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          record.is_mobile
                            ? "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]"
                            : "bg-[#f1f5f9] text-[#64748b]"
                        }`}
                      >
                        Mobile Carrier: {record.is_mobile ? "Yes" : "No"}
                      </span>
                    </div>
                  </div>
                </div>
              </DetailCard>

              <DetailCard title="Device & Identity Signals">
                <div className="divide-y divide-[#f1f6ef]">
                  <DetailRow
                    icon={ua.device === "Mobile" ? Smartphone : Monitor}
                    label="Device"
                    value={`${ua.device} · ${ua.os} · ${ua.browser}`}
                  />
                  <DetailRow icon={Cpu} label="Summary Label" value={record.device_label} />
                  <DetailRow
                    icon={Fingerprint}
                    label="Device Hash"
                    value={record.device_hash}
                    copyable
                    mono
                  />
                  <DetailRow
                    icon={Hash}
                    label="Visitor Cookie ID"
                    value={record.visitor_id}
                    copyable
                    mono
                  />
                  <DetailRow
                    icon={User}
                    label="Account Email"
                    value={record.email || "Anonymous (not signed in)"}
                    copyable={Boolean(record.email)}
                  />
                  <DetailRow
                    icon={FileText}
                    label="Full User-Agent"
                    value={record.user_agent}
                    copyable
                    mono
                  />
                </div>
              </DetailCard>

              <DetailCard title="Event & Tool Context">
                <div className="divide-y divide-[#f1f6ef]">
                  <DetailRow icon={Activity} label="Event Type" value={record.event_type} mono />
                  <DetailRow icon={Wrench} label="Tool Used" value={record.tool_slug || "Website"} mono />
                  <DetailRow icon={Link2} label="Route Path" value={record.path || "/"} copyable mono />
                  <DetailRow icon={FileText} label="File Kind" value={record.file_kind} />
                  {record.page_count != null && (
                    <DetailRow
                      icon={Hash}
                      label="Page Count"
                      value={`${record.page_count} page(s)`}
                    />
                  )}
                  <DetailRow icon={Globe} label="Referrer" value={record.referrer || "Direct"} />
                  <DetailRow icon={Calendar} label="Recorded At" value={fmtLocal(record.created_at)} />
                </div>
              </DetailCard>
            </div>

            <div className="space-y-6">
              <DetailCard
                title="Geographic Location & Map"
                badge={
                  record.country_code ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1d352a]">
                      <CountryFlag code={record.country_code} name={record.country} />
                      <span>{record.country_code}</span>
                    </span>
                  ) : undefined
                }
              >
                <div className="divide-y divide-[#f1f6ef]">
                  <div className="flex items-center gap-3 px-5 py-3">
                    <MapPin className="size-4 text-[#ea580c] shrink-0" />
                    <span className="text-xs text-[#52685d] w-32 shrink-0">Country</span>
                    <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#1d352a]">
                      <CountryFlag code={record.country_code} name={record.country} />
                      <span>
                        {record.country || "Unknown"}
                        {record.country_code ? ` (${record.country_code})` : ""}
                      </span>
                    </span>
                  </div>
                  <DetailRow icon={Globe} label="Continent" value={record.continent} />
                  <DetailRow icon={MapPin} label="Region / State" value={record.region} />
                  <DetailRow icon={MapPin} label="City" value={record.city} />
                  <DetailRow icon={MapPin} label="Postal Code" value={record.postal} copyable mono />
                  {hasCoords && (
                    <DetailRow
                      icon={MapPin}
                      label="Coordinates"
                      value={`${lat.toFixed(5)}, ${lon.toFixed(5)}`}
                      copyable
                      mono
                    />
                  )}
                </div>

                {hasCoords ? (
                  <div className="p-4 pt-2 space-y-2">
                    <div className="rounded-xl overflow-hidden border border-[#dce7d8]">
                      <iframe
                        title="Activity OpenStreetMap location"
                        src={osmEmbedUrl}
                        className="w-full h-72 block"
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                      />
                    </div>
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=13/${lat}/${lon}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[#ea580c] hover:underline"
                    >
                      <MapPin className="size-3.5" />
                      <span>Open larger map on OpenStreetMap</span>
                      <ExternalLink className="size-3" />
                    </a>
                  </div>
                ) : (
                  <div className="px-5 py-6 text-xs text-[#52685d] text-center">
                    No latitude/longitude coordinates recorded for this event.
                  </div>
                )}
              </DetailCard>

              <DetailCard title={`Related Events From This Visitor (${related.length})`}>
                {related.length === 0 ? (
                  <p className="px-5 py-6 text-xs text-[#52685d] text-center">
                    No other events recorded for this visitor or device yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#f1f6ef]">
                    {related.map((ev) => (
                      <Link
                        key={ev.id}
                        href={`/admin/activity/${ev.id}`}
                        className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-[#fafcf8] transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-measure text-[11px] font-bold text-[#15803d]">
                              {ev.event_type}
                            </span>
                            <span className="font-measure text-[11px] text-[#52685d] truncate">
                              {ev.tool_slug || ev.path || "/"}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#64748b] mt-0.5 inline-flex items-center gap-1.5">
                            <CountryFlag code={ev.country_code} name={ev.country} className="w-4 h-2.5 rounded-[2px]" />
                            <span>{ev.ipv4 || ev.ipv6 || "Local"}</span>
                            <span>·</span>
                            <span>{fmtLocal(ev.created_at)}</span>
                          </div>
                        </div>
                        <ChevronRight className="size-4 text-[#94a3b8] shrink-0" />
                      </Link>
                    ))}
                  </div>
                )}
              </DetailCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
