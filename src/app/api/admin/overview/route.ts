import { NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  await ensureSchema();
  const pool = getPool();

  const [
    userCounts,
    todayVisitors,
    monthVisitors,
    todayChecks,
    blockedAttempts,
    dailySeries,
    topCountries,
    topReferrers,
    deviceSplit,
    topTools,
  ] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*)::int AS total_users,
        COUNT(*) FILTER (WHERE email_verified = true)::int AS verified_users,
        COUNT(*) FILTER (WHERE plan_tier = 'pro')::int AS pro_users,
        COUNT(*) FILTER (WHERE plan_tier = 'business')::int AS business_users,
        COUNT(*) FILTER (WHERE banned = true)::int AS blocked_users,
        COALESCE(SUM(green_coins), 0)::int AS user_coins
      FROM users
    `),
    pool.query(`
      SELECT COUNT(DISTINCT visitor_hash)::int AS visitors,
             COALESCE(SUM(page_views), 0)::int AS page_views
      FROM visitor_daily
      WHERE day_key = CURRENT_DATE
    `),
    pool.query(`
      SELECT COUNT(DISTINCT visitor_hash)::int AS visitors,
             COALESCE(SUM(page_views), 0)::int AS page_views
      FROM visitor_daily
      WHERE day_key >= date_trunc('month', CURRENT_DATE)
    `),
    pool.query(`
      SELECT COUNT(*)::int AS checks
      FROM activity_log
      WHERE event_type IN ('studio_check', 'tool_check')
        AND created_at >= CURRENT_DATE
    `),
    pool.query(`
      SELECT COUNT(*)::int AS blocked
      FROM activity_log
      WHERE event_type = 'quota_blocked'
        AND created_at >= now() - interval '7 days'
    `),
    pool.query(`
      SELECT to_char(day_key, 'YYYY-MM-DD') AS day,
             COUNT(DISTINCT visitor_hash)::int AS visitors,
             COALESCE(SUM(page_views), 0)::int AS views,
             COALESCE(SUM(tool_runs), 0)::int AS runs
      FROM visitor_daily
      WHERE day_key >= CURRENT_DATE - interval '13 days'
      GROUP BY day_key
      ORDER BY day_key ASC
    `),
    pool.query(`
      SELECT COALESCE(country, 'Unknown') AS country,
             MAX(country_code) AS country_code,
             MAX(flag_emoji) AS flag,
             COUNT(DISTINCT visitor_hash)::int AS visitors
      FROM visitor_daily
      WHERE day_key >= CURRENT_DATE - interval '30 days'
      GROUP BY COALESCE(country, 'Unknown')
      ORDER BY visitors DESC
      LIMIT 60
    `),
    pool.query(`
      SELECT COALESCE(referrer_host, 'Direct') AS source,
             COUNT(DISTINCT visitor_hash)::int AS visitors
      FROM visitor_daily
      WHERE day_key >= CURRENT_DATE - interval '30 days'
      GROUP BY COALESCE(referrer_host, 'Direct')
      ORDER BY visitors DESC
      LIMIT 40
    `),
    pool.query(`
      SELECT COALESCE(device_type, 'Desktop') AS device,
             COUNT(DISTINCT visitor_hash)::int AS visitors
      FROM visitor_daily
      WHERE day_key >= CURRENT_DATE - interval '30 days'
      GROUP BY COALESCE(device_type, 'Desktop')
      ORDER BY visitors DESC
    `),
    pool.query(`
      SELECT COALESCE(tool_slug, 'studio') AS tool,
             COUNT(*)::int AS runs,
             COUNT(*) FILTER (WHERE user_id IS NULL)::int AS guest_runs
      FROM activity_log
      WHERE event_type IN ('studio_check', 'tool_check')
        AND created_at >= now() - interval '30 days'
      GROUP BY COALESCE(tool_slug, 'studio')
      ORDER BY runs DESC
      LIMIT 30
    `),
  ]);

  const u = userCounts.rows[0] || {};
  return NextResponse.json({
    kpis: {
      totalUsers: u.total_users || 0,
      verifiedUsers: u.verified_users || 0,
      proUsers: u.pro_users || 0,
      businessUsers: u.business_users || 0,
      blockedUsers: u.blocked_users || 0,
      coinsInCirculation: u.user_coins || 0,
      todayVisitors: todayVisitors.rows[0]?.visitors || 0,
      todayPageViews: todayVisitors.rows[0]?.page_views || 0,
      monthVisitors: monthVisitors.rows[0]?.visitors || 0,
      monthPageViews: monthVisitors.rows[0]?.page_views || 0,
      todayChecks: todayChecks.rows[0]?.checks || 0,
      blockedAttempts7d: blockedAttempts.rows[0]?.blocked || 0,
    },
    dailySeries: dailySeries.rows,
    topCountries: topCountries.rows,
    topReferrers: topReferrers.rows,
    deviceSplit: deviceSplit.rows,
    topTools: topTools.rows,
  });
}
