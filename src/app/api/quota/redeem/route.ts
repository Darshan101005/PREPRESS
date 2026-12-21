import { NextRequest, NextResponse } from "next/server";
import { getDeviceCookieFromRequest, redeemServerGreenCoins } from "@/lib/server/quota";
import { recordActivityEvent } from "@/lib/server/ip-intel";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    deviceHash?: string;
    deviceSignal?: string;
    timezone?: string;
  };

  const cookieDid = getDeviceCookieFromRequest(req);
  const result = await redeemServerGreenCoins({
    req,
    deviceHash: body.deviceHash || null,
    deviceSignal: body.deviceSignal || null,
    cookieDid,
    timezone: body.timezone || null,
  });

  if (result.ok) {
    void recordActivityEvent({
      req,
      userId: result.status.userId,
      email: result.status.email,
      visitorId: cookieDid,
      deviceHash: body.deviceHash || null,
      eventType: "coin_redeem",
      toolSlug: "wallet",
      path: "/coins",
    });
  }

  return NextResponse.json(result, { status: result.ok ? 200 : 400 });
}
