import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid activity ID." }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();

  const res = await pool.query(
    `SELECT a.*, u.name AS user_name, u.plan_tier AS user_plan, u.banned AS user_banned,
            u.green_coins AS user_coins, u.created_at AS user_created_at,
            au.id AS admin_id, au.name AS admin_name, au.role AS admin_role
     FROM activity_log a
     LEFT JOIN users u ON u.id = a.user_id
     LEFT JOIN admin_users au
       ON a.user_id IS NULL
      AND a.email IS NOT NULL
      AND a.event_type LIKE 'admin_%'
      AND lower(au.email) = lower(a.email)
     WHERE a.id = $1
     LIMIT 1`,
    [numId]
  );

  if (res.rows.length === 0) {
    return NextResponse.json({ error: "Activity record not found." }, { status: 404 });
  }

  const activity = res.rows[0];

  const related = await pool.query(
    `SELECT id, event_type, tool_slug, file_kind, path, ipv4, ipv6, country, country_code, city, created_at
     FROM activity_log
     WHERE id <> $1
       AND (
         ($2::uuid IS NOT NULL AND user_id = $2::uuid)
         OR ($3::text IS NOT NULL AND device_hash = $3::text)
         OR ($4::text IS NOT NULL AND visitor_id = $4::text)
         OR ($5::text IS NOT NULL AND lower(email) = lower($5::text))
       )
     ORDER BY created_at DESC
     LIMIT 12`,
    [
      numId,
      activity.user_id || null,
      activity.device_hash || null,
      activity.visitor_id || null,
      activity.admin_id ? activity.email : null,
    ]
  );

  return NextResponse.json({
    activity,
    relatedEvents: related.rows,
  });
}
