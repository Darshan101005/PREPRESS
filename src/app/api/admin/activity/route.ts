import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  await ensureSchema();
  const pool = getPool();

  const filter = req.nextUrl.searchParams.get("filter") || "all";
  const scope = req.nextUrl.searchParams.get("scope") || "all";
  const q = (req.nextUrl.searchParams.get("q") || "").trim();

  const conditions: string[] = [];
  const values: unknown[] = [];

  if (filter !== "all") {
    values.push(filter);
    conditions.push(`a.event_type = $${values.length}`);
  }
  if (scope === "guests") {
    conditions.push(`a.user_id IS NULL AND au.id IS NULL`);
  } else if (scope === "signed_in") {
    conditions.push(`(a.user_id IS NOT NULL OR au.id IS NOT NULL)`);
  }
  if (q) {
    values.push(`%${q}%`);
    const idx = values.length;
    conditions.push(`(
      COALESCE(a.email, '') ILIKE $${idx}
      OR COALESCE(u.name, '') ILIKE $${idx}
      OR COALESCE(au.name, '') ILIKE $${idx}
      OR COALESCE(a.ipv4, '') ILIKE $${idx}
      OR COALESCE(a.ipv6, '') ILIKE $${idx}
      OR COALESCE(a.isp, '') ILIKE $${idx}
      OR COALESCE(a.org, '') ILIKE $${idx}
      OR COALESCE(a.country, '') ILIKE $${idx}
      OR COALESCE(a.country_code, '') ILIKE $${idx}
      OR COALESCE(a.region, '') ILIKE $${idx}
      OR COALESCE(a.city, '') ILIKE $${idx}
      OR COALESCE(a.postal, '') ILIKE $${idx}
      OR COALESCE(a.continent, '') ILIKE $${idx}
      OR COALESCE(a.tool_slug, '') ILIKE $${idx}
      OR COALESCE(a.event_type, '') ILIKE $${idx}
      OR COALESCE(a.path, '') ILIKE $${idx}
      OR COALESCE(a.file_kind, '') ILIKE $${idx}
      OR COALESCE(a.device_label, '') ILIKE $${idx}
      OR COALESCE(a.user_agent, '') ILIKE $${idx}
      OR COALESCE(a.visitor_id, '') ILIKE $${idx}
      OR COALESCE(a.device_hash, '') ILIKE $${idx}
      OR COALESCE(a.vpn_service, '') ILIKE $${idx}
      OR COALESCE(a.referrer, '') ILIKE $${idx}
      OR COALESCE(a.timezone_id, '') ILIKE $${idx}
      OR CAST(a.id AS TEXT) ILIKE $${idx}
    )`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await pool.query(
    `SELECT a.id, a.user_id, a.email, u.name AS user_name,
            au.id AS admin_id, au.name AS admin_name, au.role AS admin_role,
            a.visitor_id, a.device_hash,
            a.event_type, a.tool_slug, a.file_kind, a.page_count,
            a.ipv4, a.ipv6, a.country, a.country_code, a.region, a.city, a.latitude, a.longitude,
            a.flag_emoji, a.isp, a.org, a.is_vpn, a.vpn_service, a.is_proxy, a.is_tor,
            a.device_label, a.path, a.referrer, a.created_at
     FROM activity_log a
     LEFT JOIN users u ON u.id = a.user_id
     LEFT JOIN admin_users au
       ON a.user_id IS NULL
      AND a.email IS NOT NULL
      AND a.event_type LIKE 'admin_%'
      AND lower(au.email) = lower(a.email)
     ${whereClause}
     ORDER BY a.created_at DESC
     LIMIT 150`,
    values
  );

  return NextResponse.json({ events: res.rows });
}
