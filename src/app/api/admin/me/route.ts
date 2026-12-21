import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/server/auth";
import { isDatabaseConfigured } from "@/lib/server/db";
import { isChennaiLocation, lookupGeoIp } from "@/lib/server/ip-intel";

export async function GET(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    const geo = await lookupGeoIp(req);
    return NextResponse.json({
      admin: null,
      dbConfigured: false,
      adminLoginAllowed: isChennaiLocation(geo),
    });
  }
  const admin = await getCurrentAdmin();
  if (admin) {
    return NextResponse.json({
      admin,
      dbConfigured: true,
      adminLoginAllowed: true,
    });
  }
  const geo = await lookupGeoIp(req);
  return NextResponse.json({
    admin: null,
    dbConfigured: true,
    adminLoginAllowed: isChennaiLocation(geo),
  });
}
