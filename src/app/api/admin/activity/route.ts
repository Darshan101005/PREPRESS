import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";

function normalizeTimeZone(raw?: string | null): string {
  const candidate = (raw || "").trim();
  if (!candidate) return "UTC";
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return "UTC";
  }
}

function isIsoDate(raw?: string | null): raw is string {
  return Boolean(raw && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()));
}

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  await ensureSchema();
  const pool = getPool();

  const filter = req.nextUrl.searchParams.get("filter") || "all";
  const scope = req.nextUrl.searchParams.get("scope") || "all";
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const dateMode = (req.nextUrl.searchParams.get("dateMode") || "all").trim();
  const dateParam = (req.nextUrl.searchParams.get("date") || "").trim();
  const tz = normalizeTimeZone(req.nextUrl.searchParams.get("tz"));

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

  if (dateMode === "today") {
    values.push(tz);
    const tzIdx = values.length;
    conditions.push(`(a.created_at AT TIME ZONE $${tzIdx})::date = (now() AT TIME ZONE $${tzIdx})::date`);
  } else if (dateMode === "yesterday") {
    values.push(tz);
    const tzIdx = values.length;
    conditions.push(`(a.created_at AT TIME ZONE $${tzIdx})::date = ((now() AT TIME ZONE $${tzIdx})::date - 1)`);
  } else if (dateMode === "custom" && isIsoDate(dateParam)) {
    values.push(tz);
    const tzIdx = values.length;
    values.push(dateParam.trim());
    const dateIdx = values.length;
    conditions.push(`(a.created_at AT TIME ZONE $${tzIdx})::date = $${dateIdx}::date`);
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

  const [res, countRes] = await Promise.all([
    pool.query(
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
       LIMIT 250`,
      values
    ),
    pool.query(
      `SELECT COUNT(*)::int AS total
       FROM activity_log a
       LEFT JOIN users u ON u.id = a.user_id
       LEFT JOIN admin_users au
         ON a.user_id IS NULL
        AND a.email IS NOT NULL
        AND a.event_type LIKE 'admin_%'
        AND lower(au.email) = lower(a.email)
       ${whereClause}`,
      values
    ),
  ]);

  return NextResponse.json({
    events: res.rows,
    totalCount: countRes.rows[0]?.total ?? res.rows.length,
  });
}

export async function DELETE(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  await ensureSchema();
  const pool = getPool();

  const body = (await req.json().catch(() => ({}))) as {
    scope?: "15m" | "30m" | "1d" | "date" | "all";
    date?: string;
    tz?: string;
    preview?: boolean;
  };

  const scope = body.scope;
  const tz = normalizeTimeZone(body.tz);
  const preview = Boolean(body.preview);

  let whereSql = "";
  const params: unknown[] = [];

  if (scope === "15m") {
    whereSql = `WHERE created_at >= now() - interval '15 minutes'`;
  } else if (scope === "30m") {
    whereSql = `WHERE created_at >= now() - interval '30 minutes'`;
  } else if (scope === "1d") {
    whereSql = `WHERE created_at >= now() - interval '1 day'`;
  } else if (scope === "date") {
    if (!isIsoDate(body.date)) {
      return NextResponse.json({ error: "Select a valid date to clear." }, { status: 400 });
    }
    params.push(tz, body.date.trim());
    whereSql = `WHERE (created_at AT TIME ZONE $1)::date = $2::date`;
  } else if (scope === "all") {
    whereSql = "";
  } else {
    return NextResponse.json({ error: "Invalid deletion scope." }, { status: 400 });
  }

  if (preview) {
    const countRes = await pool.query(
      `SELECT COUNT(*)::int AS total FROM activity_log ${whereSql}`,
      params
    );
    return NextResponse.json({ ok: true, count: countRes.rows[0]?.total ?? 0 });
  }

  const delRes = await pool.query(`DELETE FROM activity_log ${whereSql}`, params);
  return NextResponse.json({ ok: true, deletedCount: delRes.rowCount ?? 0 });
}
