import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  await ensureSchema();
  const pool = getPool();

  const q = (req.nextUrl.searchParams.get("q") || "").trim().toLowerCase();
  const plan = req.nextUrl.searchParams.get("plan") || "all";
  const status = req.nextUrl.searchParams.get("status") || "all";

  const conditions: string[] = [];
  const values: unknown[] = [];

  if (q) {
    values.push(`%${q}%`);
    conditions.push(`(lower(u.email) LIKE $${values.length} OR lower(u.name) LIKE $${values.length})`);
  }
  if (plan !== "all") {
    values.push(plan);
    conditions.push(`u.plan_tier = $${values.length}`);
  }
  if (status === "blocked") {
    conditions.push(`u.banned = true`);
  } else if (status === "active") {
    conditions.push(`u.banned = false`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const res = await pool.query(
    `SELECT u.id, u.email, u.name, u.email_verified, u.plan_tier, u.monthly_runs_used,
            u.green_coins, u.bonus_runs, u.timezone, u.banned, u.ban_reason,
            u.totp_enabled, u.last_seen_at, u.created_at,
            EXISTS(SELECT 1 FROM user_identities ui WHERE ui.user_id = u.id AND ui.provider = 'google') AS google_connected,
            la.ipv4, la.ipv6, la.country, la.country_code, la.city, la.flag_emoji, la.device_label, la.is_vpn
     FROM users u
     LEFT JOIN LATERAL (
       SELECT ipv4, ipv6, country, country_code, city, flag_emoji, device_label, is_vpn
       FROM activity_log
       WHERE user_id = u.id
       ORDER BY created_at DESC
       LIMIT 1
     ) la ON true
     ${whereClause}
     ORDER BY u.created_at DESC
     LIMIT 200`,
    values
  );

  return NextResponse.json({ customers: res.rows });
}
