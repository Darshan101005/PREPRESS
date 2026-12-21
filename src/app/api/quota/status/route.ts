import { NextRequest, NextResponse } from "next/server";
import { DEVICE_ID_COOKIE, generateOpaqueToken } from "@/lib/server/auth";
import { getDeviceCookieFromRequest, getServerQuotaStatus } from "@/lib/server/quota";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    deviceHash?: string;
    deviceSignal?: string;
    timezone?: string;
  };

  let cookieDid = getDeviceCookieFromRequest(req);
  let issuedNewCookie = false;
  if (!cookieDid) {
    cookieDid = generateOpaqueToken(24);
    issuedNewCookie = true;
  }

  const status = await getServerQuotaStatus({
    req,
    deviceHash: body.deviceHash || null,
    deviceSignal: body.deviceSignal || null,
    cookieDid,
    timezone: body.timezone || null,
  });

  const res = NextResponse.json(status);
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
