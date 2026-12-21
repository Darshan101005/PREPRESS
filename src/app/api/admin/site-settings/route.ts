import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/server/auth";
import { getSiteSettings, saveSiteSettings } from "@/lib/server/site-settings";
import type { SiteSettings } from "@/lib/site-settings-types";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  const settings = await getSiteSettings();
  return NextResponse.json({ settings });
}

export async function PUT(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<SiteSettings>;
  const saved = await saveSiteSettings(body);
  return NextResponse.json({ ok: true, settings: saved });
}
