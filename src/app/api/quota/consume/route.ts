import { NextRequest, NextResponse } from "next/server";
import { DEVICE_ID_COOKIE, generateOpaqueToken } from "@/lib/server/auth";
import {
  consumeServerQuota,
  getDeviceCookieFromRequest,
  getServerQuotaStatus,
} from "@/lib/server/quota";
import { recordActivityEvent } from "@/lib/server/ip-intel";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { getSiteSettings } from "@/lib/server/site-settings";
import type { ToolSlug } from "@/lib/tools-catalog";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    deviceHash?: string;
    deviceSignal?: string;
    timezone?: string;
    toolSlug?: string;
    fileKind?: string;
    pageCount?: number;
    path?: string;
    isSample?: boolean;
  };

  let cookieDid = getDeviceCookieFromRequest(req);
  let issuedNewCookie = false;
  if (!cookieDid) {
    cookieDid = generateOpaqueToken(24);
    issuedNewCookie = true;
  }

  const toolSlug = (body.toolSlug || "studio").trim().slice(0, 60);
  const siteSettings = await getSiteSettings();
  const toolCfg = toolSlug !== "studio" ? siteSettings.tools[toolSlug as ToolSlug] : null;

  if (toolCfg && !toolCfg.visible) {
    return NextResponse.json(
      {
        allowed: false,
        disabled: true,
        error: "This tool is currently disabled by the site administrator.",
      },
      { status: 403 }
    );
  }

  if (toolCfg && toolCfg.proOnly) {
    const precheck = await getServerQuotaStatus({
      req,
      deviceHash: body.deviceHash || null,
      deviceSignal: body.deviceSignal || null,
      cookieDid,
      timezone: body.timezone || null,
    });
    if (precheck.planTier === "free") {
      return NextResponse.json(
        {
          allowed: false,
          locked: true,
          error: "Upgrade to Pro or Business to unlock this commercial prepress tool.",
          status: precheck,
        },
        { status: 403 }
      );
    }
  }

  const isSample = Boolean(body.isSample);
  const result = await consumeServerQuota({
    req,
    deviceHash: body.deviceHash || null,
    deviceSignal: body.deviceSignal || null,
    cookieDid,
    timezone: body.timezone || null,
    toolSlug,
    isSample,
    description: isSample
      ? `Sample preflight (${toolSlug})`
      : toolSlug === "studio"
        ? `Studio preflight check (${body.fileKind || "document"})`
        : `Tool check (${toolSlug})`,
  });

  void recordActivityEvent({
    req,
    userId: result.status.userId,
    email: result.status.email,
    visitorId: cookieDid,
    deviceHash: body.deviceHash || null,
    eventType: result.allowed
      ? toolSlug === "studio"
        ? "studio_check"
        : "tool_check"
      : "quota_blocked",
    toolSlug,
    fileKind: body.fileKind || null,
    pageCount: typeof body.pageCount === "number" ? body.pageCount : null,
    path: body.path || (toolSlug === "studio" ? "/studio" : `/tools/${toolSlug}`),
  });

  if (result.allowed && isDatabaseConfigured()) {
    try {
      await ensureSchema();
      const pool = getPool();
      const visitorHash = (body.deviceHash || cookieDid || "anon").slice(0, 64);
      await pool.query(
        `UPDATE visitor_daily SET tool_runs = tool_runs + 1, last_seen_at = now()
         WHERE day_key = $1 AND visitor_hash = $2`,
        [result.status.dayKey, visitorHash]
      );
    } catch {}
  }

  const res = NextResponse.json(result, { status: result.allowed ? 200 : 429 });
  if (issuedNewCookie) {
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
