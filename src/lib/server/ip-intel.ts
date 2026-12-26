import https from "https";
import type { NextRequest } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "./db";

export interface GeoIpDetails {
  ipv4: string | null;
  ipv6: string | null;
  continent: string | null;
  country: string | null;
  countryCode: string | null;
  region: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  postal: string | null;
  flagEmoji: string | null;
  isp: string | null;
  org: string | null;
  timezoneId: string | null;
  isVpn: boolean;
  vpnService: string | null;
  isProxy: boolean;
  isTor: boolean;
  isDatacenter: boolean;
  isMobile: boolean;
}

const geoCache = new Map<string, { expires: number; data: GeoIpDetails }>();
const GEO_TTL_MS = 15 * 60 * 1000;

export function isIPv4(ip: string): boolean {
  return /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip);
}

export function normalizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let ip = raw.trim();
  if (!ip) return null;
  if (ip.startsWith("[") && ip.includes("]")) {
    ip = ip.slice(1, ip.indexOf("]"));
  }
  if (ip.toLowerCase().startsWith("::ffff:")) {
    const mapped = ip.slice(7);
    if (isIPv4(mapped)) ip = mapped;
  }
  if (
    ip === "::1" ||
    ip === "127.0.0.1" ||
    ip === "0.0.0.0" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("127.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    ip.toLowerCase().startsWith("fc") ||
    ip.toLowerCase().startsWith("fd") ||
    ip.toLowerCase().startsWith("fe80:")
  ) {
    return null;
  }
  return ip;
}

export function isChennaiLocation(geo: GeoIpDetails): boolean {
  const city = (geo.city || "").trim().toLowerCase();
  return city === "chennai" || city.includes("chennai") || city === "madras";
}

export function extractClientIPs(req: NextRequest | Request): {
  ipv4: string | null;
  ipv6: string | null;
} {
  const headers = req.headers;

  if (process.env.VERCEL) {
    const vercelFwd = headers.get("x-vercel-forwarded-for");
    if (vercelFwd) {
      for (const raw of vercelFwd.split(",")) {
        const clean = normalizeIp(raw);
        if (!clean) continue;
        return isIPv4(clean) ? { ipv4: clean, ipv6: null } : { ipv4: null, ipv6: clean };
      }
    }
    return { ipv4: null, ipv6: null };
  }

  const orderedSources: (string | null)[] = [
    headers.get("x-vercel-forwarded-for"),
    headers.get("cf-connecting-ip"),
    headers.get("x-real-ip"),
    headers.get("x-forwarded-for"),
  ];

  for (const src of orderedSources) {
    if (!src) continue;
    for (const raw of src.split(",")) {
      const clean = normalizeIp(raw);
      if (!clean) continue;
      return isIPv4(clean) ? { ipv4: clean, ipv6: null } : { ipv4: null, ipv6: clean };
    }
  }

  return { ipv4: null, ipv6: null };
}

export function extractClientIP(req: NextRequest | Request): string | null {
  const { ipv4, ipv6 } = extractClientIPs(req);
  return ipv4 || ipv6;
}

function decodeHeaderValue(val: string | null): string | null {
  if (!val) return null;
  try {
    const decoded = decodeURIComponent(val).trim();
    return decoded || null;
  } catch {
    return val.trim() || null;
  }
}

function countryNameFromCode(code: string | null): string | null {
  if (!code || code.length !== 2) return null;
  try {
    const dn = new Intl.DisplayNames(["en"], { type: "region" });
    return dn.of(code.toUpperCase()) || null;
  } catch {
    return null;
  }
}

function readVercelGeoHeaders(req: NextRequest | Request) {
  const h = req.headers;
  const countryCode = decodeHeaderValue(h.get("x-vercel-ip-country"))?.toUpperCase() || null;
  const city = decodeHeaderValue(h.get("x-vercel-ip-city"));
  const region = decodeHeaderValue(h.get("x-vercel-ip-country-region"));
  const postal = decodeHeaderValue(h.get("x-vercel-ip-postal-code"));
  const timezoneId = decodeHeaderValue(h.get("x-vercel-ip-timezone"));
  const latRaw = h.get("x-vercel-ip-latitude");
  const lonRaw = h.get("x-vercel-ip-longitude");
  const latNum = latRaw ? Number(latRaw) : NaN;
  const lonNum = lonRaw ? Number(lonRaw) : NaN;

  return {
    countryCode,
    country: countryNameFromCode(countryCode),
    city,
    region,
    postal,
    timezoneId,
    latitude: Number.isFinite(latNum) ? latNum : null,
    longitude: Number.isFinite(lonNum) ? lonNum : null,
  };
}

export function parseDeviceLabel(ua: string): {
  label: string;
  browser: string;
  os: string;
  deviceType: "Desktop" | "Mobile" | "Tablet";
} {
  if (!ua) {
    return { label: "Unknown device", browser: "Browser", os: "Unknown OS", deviceType: "Desktop" };
  }
  let browser = "Browser";
  if (ua.includes("Edg/")) browser = "Edge";
  else if (ua.includes("OPR/") || ua.includes("Opera")) browser = "Opera";
  else if (ua.includes("SamsungBrowser")) browser = "Samsung Internet";
  else if (ua.includes("Chrome/")) browser = "Chrome";
  else if (ua.includes("Firefox/")) browser = "Firefox";
  else if (ua.includes("Safari/")) browser = "Safari";

  let os = "Unknown OS";
  if (ua.includes("iPhone")) os = "iPhone (iOS)";
  else if (ua.includes("iPad")) os = "iPad (iPadOS)";
  else if (ua.includes("Android")) os = "Android";
  else if (ua.includes("Windows")) os = "Windows";
  else if (ua.includes("Mac OS X") || ua.includes("Macintosh")) os = "macOS";
  else if (ua.includes("Linux")) os = "Linux";

  const deviceType: "Desktop" | "Mobile" | "Tablet" =
    /iPad|Tablet/i.test(ua)
      ? "Tablet"
      : /Mobile|Android|iPhone|iPod/i.test(ua)
        ? "Mobile"
        : "Desktop";

  return { label: `${browser} on ${os}`, browser, os, deviceType };
}

function nativeHttpsGet(url: string): Promise<{ status: number; data: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      url,
      { headers: { "User-Agent": "prepress-server/1.0", Accept: "application/json" }, timeout: 4500 },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
          try {
            resolve({ status: res.statusCode || 0, data: JSON.parse(body) });
          } catch {
            reject(new Error("Invalid JSON"));
          }
        });
      }
    );
    req.on("error", reject);
    req.on("timeout", () => {
      req.destroy();
      reject(new Error("Timeout"));
    });
  });
}

async function resolveLocalDevPublicIPv4(): Promise<string | null> {
  try {
    const res = await fetch("https://api4.ipify.org?format=json", {
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = (await res.json()) as { ip?: string };
      if (data.ip && isIPv4(data.ip)) return data.ip;
    }
  } catch {}
  return null;
}

async function resolveLocalDevPublicIPv6(): Promise<string | null> {
  try {
    const res = await fetch("https://api64.ipify.org?format=json", {
      signal: AbortSignal.timeout(2500),
    });
    if (res.ok) {
      const data = (await res.json()) as { ip?: string };
      if (data.ip && data.ip.includes(":")) return data.ip;
    }
  } catch {}
  return null;
}

export async function lookupGeoIp(req: NextRequest | Request): Promise<GeoIpDetails> {
  let { ipv4, ipv6 } = extractClientIPs(req);
  const vercelGeo = readVercelGeoHeaders(req);
  const isLocalDev = process.env.NODE_ENV !== "production" && !process.env.VERCEL;

  if (!ipv4 && !ipv6 && isLocalDev) {
    const publicIp = await resolveLocalDevPublicIPv4();
    if (publicIp) {
      ipv4 = publicIp;
    } else {
      const fallbackV6 = await resolveLocalDevPublicIPv6();
      if (fallbackV6) ipv6 = fallbackV6;
    }
  }

  const targetIp = ipv4 || ipv6;
  if (!targetIp) {
    return {
      ipv4: null,
      ipv6: null,
      continent: null,
      country: vercelGeo.country,
      countryCode: vercelGeo.countryCode,
      region: vercelGeo.region,
      city: vercelGeo.city,
      latitude: vercelGeo.latitude,
      longitude: vercelGeo.longitude,
      postal: vercelGeo.postal,
      flagEmoji: null,
      isp: null,
      org: null,
      timezoneId: vercelGeo.timezoneId,
      isVpn: false,
      vpnService: null,
      isProxy: false,
      isTor: false,
      isDatacenter: false,
      isMobile: false,
    };
  }

  const cached = geoCache.get(targetIp);
  if (cached && cached.expires > Date.now()) {
    return {
      ...cached.data,
      ipv4: ipv4 || cached.data.ipv4,
      ipv6: ipv6 || cached.data.ipv6,
      countryCode: vercelGeo.countryCode || cached.data.countryCode,
      country: vercelGeo.country || cached.data.country,
      city: vercelGeo.city || cached.data.city,
      region: vercelGeo.region || cached.data.region,
      latitude: vercelGeo.latitude ?? cached.data.latitude,
      longitude: vercelGeo.longitude ?? cached.data.longitude,
      postal: vercelGeo.postal || cached.data.postal,
      timezoneId: vercelGeo.timezoneId || cached.data.timezoneId,
    };
  }

  const [ipwhoRes, ipapiRes] = await Promise.allSettled([
    nativeHttpsGet(`https://ipwho.is/${encodeURIComponent(targetIp)}`),
    fetch(`https://api.ipapi.is/?q=${encodeURIComponent(targetIp)}`, {
      headers: { "User-Agent": "prepress-server/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(4500),
    }),
  ]);

  let ipwho: Record<string, unknown> | null = null;
  let ipapi: Record<string, unknown> | null = null;

  if (ipwhoRes.status === "fulfilled" && ipwhoRes.value.status >= 200 && ipwhoRes.value.status < 300) {
    const d = ipwhoRes.value.data;
    if (d.success !== false) ipwho = d;
  }
  if (ipapiRes.status === "fulfilled" && ipapiRes.value.ok) {
    try {
      ipapi = (await ipapiRes.value.json()) as Record<string, unknown>;
    } catch {}
  }

  const flag = (ipwho?.flag as Record<string, unknown> | undefined) ?? undefined;
  const connection = (ipwho?.connection as Record<string, unknown> | undefined) ?? undefined;
  const tz = (ipwho?.timezone as Record<string, unknown> | undefined) ?? undefined;
  const company = (ipapi?.company as Record<string, unknown> | undefined) ?? undefined;
  const asn = (ipapi?.asn as Record<string, unknown> | undefined) ?? undefined;
  const location = (ipapi?.location as Record<string, unknown> | undefined) ?? undefined;
  const vpn = (ipapi?.vpn as Record<string, unknown> | undefined) ?? undefined;

  const resolvedCountryCode =
    (vercelGeo.countryCode ||
      (ipwho?.country_code as string) ||
      (location?.country_code as string) ||
      "")
      .trim()
      .toUpperCase() || null;

  const details: GeoIpDetails = {
    ipv4,
    ipv6,
    continent: (ipwho?.continent as string) || (location?.continent as string) || null,
    country:
      vercelGeo.country ||
      (ipwho?.country as string) ||
      (location?.country as string) ||
      countryNameFromCode(resolvedCountryCode),
    countryCode: resolvedCountryCode,
    region: vercelGeo.region || (ipwho?.region as string) || (location?.state as string) || null,
    city: vercelGeo.city || (ipwho?.city as string) || (location?.city as string) || null,
    latitude:
      typeof ipwho?.latitude === "number"
        ? ipwho.latitude
        : typeof location?.latitude === "number"
          ? location.latitude
          : vercelGeo.latitude,
    longitude:
      typeof ipwho?.longitude === "number"
        ? ipwho.longitude
        : typeof location?.longitude === "number"
          ? location.longitude
          : vercelGeo.longitude,
    postal: (ipwho?.postal as string) || (location?.zip as string) || vercelGeo.postal,
    flagEmoji: (flag?.emoji as string) || null,
    isp:
      (connection?.isp as string) ||
      (asn?.org as string) ||
      (company?.name as string) ||
      null,
    org:
      (connection?.org as string) ||
      (company?.name as string) ||
      (asn?.org as string) ||
      null,
    timezoneId:
      (tz?.id as string) || (location?.timezone as string) || vercelGeo.timezoneId,
    isVpn: Boolean(ipapi?.is_vpn),
    vpnService: (vpn?.service as string) || null,
    isProxy: Boolean(ipapi?.is_proxy),
    isTor: Boolean(ipapi?.is_tor),
    isDatacenter: Boolean(ipapi?.is_datacenter),
    isMobile: Boolean(ipapi?.is_mobile),
  };

  if (geoCache.size > 500) {
    const firstKey = geoCache.keys().next().value;
    if (firstKey) geoCache.delete(firstKey);
  }
  geoCache.set(targetIp, { expires: Date.now() + GEO_TTL_MS, data: details });
  return details;
}

export async function recordActivityEvent(params: {
  req: NextRequest | Request;
  userId?: string | null;
  email?: string | null;
  visitorId?: string | null;
  deviceHash?: string | null;
  eventType: string;
  toolSlug?: string | null;
  fileKind?: string | null;
  pageCount?: number | null;
  path?: string | null;
  referrer?: string | null;
}): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    await ensureSchema();
    const pool = getPool();
    const ua = params.req.headers.get("user-agent") || "";
    const dev = parseDeviceLabel(ua);
    const geo = await lookupGeoIp(params.req);

    await pool.query(
      `INSERT INTO activity_log (
        user_id, email, visitor_id, device_hash, event_type, tool_slug, file_kind, page_count,
        ipv4, ipv6, continent, country, country_code, region, city, latitude, longitude, postal,
        flag_emoji, isp, org, timezone_id, is_vpn, vpn_service, is_proxy, is_tor, is_datacenter,
        is_mobile, user_agent, device_label, path, referrer
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,
        $9,$10,$11,$12,$13,$14,$15,$16,$17,$18,
        $19,$20,$21,$22,$23,$24,$25,$26,$27,
        $28,$29,$30,$31,$32
      )`,
      [
        params.userId || null,
        params.email || null,
        params.visitorId || null,
        params.deviceHash || null,
        params.eventType,
        params.toolSlug || null,
        params.fileKind || null,
        params.pageCount ?? null,
        geo.ipv4,
        geo.ipv6,
        geo.continent,
        geo.country,
        geo.countryCode,
        geo.region,
        geo.city,
        geo.latitude,
        geo.longitude,
        geo.postal,
        geo.flagEmoji,
        geo.isp,
        geo.org,
        geo.timezoneId,
        geo.isVpn,
        geo.vpnService,
        geo.isProxy,
        geo.isTor,
        geo.isDatacenter,
        geo.isMobile,
        ua || null,
        dev.label,
        params.path || null,
        params.referrer || null,
      ]
    );

    if (params.userId) {
      await pool.query(`UPDATE users SET last_seen_at = now() WHERE id = $1`, [params.userId]);
    }
  } catch {}
}
