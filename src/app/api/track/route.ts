import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import {
  DEVICE_ID_COOKIE,
  generateOpaqueToken,
  getCurrentUser,
  getLocalDayKey,
} from "@/lib/server/auth";
import {
  extractClientIP,
  lookupGeoIp,
  parseDeviceLabel,
  recordActivityEvent,
} from "@/lib/server/ip-intel";

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ ok: true, tracked: false });
  }

  const body = (await req.json().catch(() => ({}))) as {
    path?: string;
    referrer?: string;
    deviceHash?: string;
    timezone?: string;
    eventType?: string;
    toolSlug?: string;
  };

  let cookieDid = req.cookies.get(DEVICE_ID_COOKIE)?.value || null;
  let issuedNew = false;
  if (!cookieDid) {
    cookieDid = generateOpaqueToken(24);
    issuedNew = true;
  }

  try {
    await ensureSchema();
    const pool = getPool();
    const user = await getCurrentUser();
    const tz = body.timezone || "UTC";
    const dayKey = getLocalDayKey(tz);
    const ua = req.headers.get("user-agent") || "";
    const dev = parseDeviceLabel(ua);
    const geo = await lookupGeoIp(req);
    const ip = extractClientIP(req) || geo.ipv4 || geo.ipv6 || "local";

    const visitorHash = (
      body.deviceHash ||
      crypto.createHash("sha256").update(`${cookieDid}|${ip}`).digest("hex")
    ).slice(0, 64);

    let referrerHost = "Direct";
    if (body.referrer) {
      try {
        const parsed = new URL(body.referrer);
        if (parsed.hostname && !parsed.hostname.includes("localhost") && !parsed.hostname.includes("tryprepress.xyz")) {
          referrerHost = parsed.hostname.replace(/^www\./, "");
        }
      } catch {}
    }

    const path = (body.path || "/").slice(0, 180);

    await pool.query(
      `INSERT INTO visitor_daily (
         day_key, visitor_hash, user_id, country, country_code, city, flag_emoji,
         device_type, referrer_host, first_path, page_views, last_seen_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,1,now())
       ON CONFLICT (day_key, visitor_hash)
       DO UPDATE SET page_views = visitor_daily.page_views + 1,
                     user_id = COALESCE(visitor_daily.user_id, EXCLUDED.user_id),
                     country = COALESCE(visitor_daily.country, EXCLUDED.country),
                     country_code = COALESCE(visitor_daily.country_code, EXCLUDED.country_code),
                     city = COALESCE(visitor_daily.city, EXCLUDED.city),
                     flag_emoji = COALESCE(visitor_daily.flag_emoji, EXCLUDED.flag_emoji),
                     last_seen_at = now()`,
      [
        dayKey,
        visitorHash,
        user?.id || null,
        geo.country,
        geo.countryCode,
        geo.city,
        geo.flagEmoji,
        dev.deviceType,
        referrerHost,
        path,
      ]
    );

    const ALLOWED_TRACK_EVENTS = new Set([
      "page_view",
      "studio_open",
      "tool_open",
      "sample_load",
      "autofix_export",
      "tool_export",
    ]);
    const cleanEventType =
      body.eventType && ALLOWED_TRACK_EVENTS.has(body.eventType) ? body.eventType : null;

    if (cleanEventType && cleanEventType !== "page_view") {
      void recordActivityEvent({
        req,
        userId: user?.id || null,
        email: user?.email || null,
        visitorId: cookieDid,
        deviceHash: body.deviceHash || null,
        eventType: cleanEventType,
        toolSlug: body.toolSlug ? String(body.toolSlug).slice(0, 64) : null,
        path,
        referrer: referrerHost,
      });
    } else if (path.startsWith("/tools/") || path === "/studio") {
      void recordActivityEvent({
        req,
        userId: user?.id || null,
        email: user?.email || null,
        visitorId: cookieDid,
        deviceHash: body.deviceHash || null,
        eventType: "page_view",
        toolSlug: path.startsWith("/tools/") ? path.replace("/tools/", "") : "studio",
        path,
        referrer: referrerHost,
      });
    }
  } catch {}

  const res = NextResponse.json({ ok: true, tracked: true });
  if (issuedNew) {
    res.cookies.set(DEVICE_ID_COOKIE, cookieDid, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 365 * 24 * 60 * 60,
    });
  }
  return res;
}
