import { NextRequest, NextResponse } from "next/server";
import { lookupGeoIp } from "@/lib/server/ip-intel";

export async function GET(req: NextRequest) {
  const geo = await lookupGeoIp(req);
  const preferredIp = geo.ipv4 || geo.ipv6 || null;
  const ipVersion = geo.ipv4 ? "IPv4" : geo.ipv6 ? "IPv6" : null;

  return NextResponse.json(
    {
      ip: preferredIp,
      ipVersion,
      ipv4: geo.ipv4,
      ipv6: geo.ipv6,
      country: geo.country,
      countryCode: geo.countryCode,
      city: geo.city,
    },
    {
      headers: {
        "Cache-Control": "private, max-age=120",
      },
    }
  );
}
