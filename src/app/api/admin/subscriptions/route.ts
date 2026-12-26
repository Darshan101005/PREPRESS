import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";
import { normalizeOrderRow } from "@/lib/server/payments";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  await ensureSchema();
  const pool = getPool();

  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const status = (req.nextUrl.searchParams.get("status") || "all").trim();
  const plan = (req.nextUrl.searchParams.get("plan") || "all").trim();
  const env = (req.nextUrl.searchParams.get("env") || "all").trim();

  const conditions: string[] = [];
  const values: unknown[] = [];

  if (status !== "all") {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }
  if (plan !== "all") {
    values.push(plan);
    conditions.push(`plan_tier = $${values.length}`);
  }
  if (env !== "all") {
    values.push(env);
    conditions.push(`gateway_env = $${values.length}`);
  }
  if (q) {
    values.push(`%${q}%`);
    const idx = values.length;
    conditions.push(`(
      order_ref ILIKE $${idx}
      OR user_email ILIKE $${idx}
      OR customer_name ILIKE $${idx}
      OR COALESCE(dodo_payment_id, '') ILIKE $${idx}
      OR COALESCE(dodo_session_id, '') ILIKE $${idx}
      OR COALESCE(dodo_invoice_id, '') ILIKE $${idx}
      OR COALESCE(card_last_four, '') ILIKE $${idx}
      OR COALESCE(card_network, '') ILIKE $${idx}
      OR COALESCE(promo_code, '') ILIKE $${idx}
      OR COALESCE(payment_method, '') ILIKE $${idx}
    )`);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const kpiEnvFilter = env === "test_mode" ? "test_mode" : "live_mode";

  const [ordersRes, kpiRes, activeSubsRes] = await Promise.all([
    pool.query(
      `SELECT * FROM payment_orders ${whereSql} ORDER BY created_at DESC LIMIT 200`,
      values
    ),
    pool.query(
      `SELECT
        COUNT(*)::int AS total_orders,
        COUNT(*) FILTER (WHERE status = 'succeeded')::int AS paid_count,
        COUNT(*) FILTER (WHERE status IN ('pending', 'processing'))::int AS pending_count,
        COUNT(*) FILTER (WHERE status IN ('failed', 'cancelled', 'expired'))::int AS failed_count,
        COUNT(*) FILTER (WHERE status = 'refunded')::int AS refunded_count,
        COALESCE(SUM(final_amount) FILTER (WHERE status = 'succeeded' AND currency = 'INR' AND gateway_env = $1), 0)::float AS revenue_inr,
        COALESCE(SUM(final_amount) FILTER (WHERE status = 'succeeded' AND currency = 'USD' AND gateway_env = $1), 0)::float AS revenue_usd,
        COALESCE(SUM(coins_used) FILTER (WHERE status = 'succeeded' AND gateway_env = $1), 0)::int AS total_coins_redeemed
      FROM payment_orders`,
      [kpiEnvFilter]
    ),
    pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE plan_tier = 'pro' AND (plan_expires_at IS NULL OR plan_expires_at > now()))::int AS active_pro,
        COUNT(*) FILTER (WHERE plan_tier = 'business' AND (plan_expires_at IS NULL OR plan_expires_at > now()))::int AS active_business
      FROM users
    `),
  ]);

  const k = kpiRes.rows[0] || {};
  const s = activeSubsRes.rows[0] || {};

  return NextResponse.json({
    orders: ordersRes.rows.map((r) => normalizeOrderRow(r)),
    kpis: {
      totalOrders: k.total_orders || 0,
      paidCount: k.paid_count || 0,
      pendingCount: k.pending_count || 0,
      failedCount: k.failed_count || 0,
      refundedCount: k.refunded_count || 0,
      revenueInr: Number(k.revenue_inr || 0),
      revenueUsd: Number(k.revenue_usd || 0),
      totalCoinsRedeemed: k.total_coins_redeemed || 0,
      activePro: s.active_pro || 0,
      activeBusiness: s.active_business || 0,
    },
  });
}
