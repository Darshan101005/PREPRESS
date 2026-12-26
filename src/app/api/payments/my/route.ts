import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";
import { getDeviceCookieFromRequest, getServerQuotaStatus } from "@/lib/server/quota";
import {
  normalizeOrderRow,
  serializeOrderForCustomer,
  syncOrderWithDodo,
} from "@/lib/server/payments";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureSchema();
  const pool = getPool();

  const recentPending = await pool.query(
    `SELECT order_ref FROM payment_orders
     WHERE user_id = $1 AND status IN ('pending', 'processing')
     ORDER BY created_at DESC LIMIT 5`,
    [user.id]
  );
  for (const row of recentPending.rows) {
    await syncOrderWithDodo(String(row.order_ref)).catch(() => null);
  }

  const [quota, ordersRes] = await Promise.all([
    getServerQuotaStatus({
      req,
      cookieDid: getDeviceCookieFromRequest(req),
    }),
    pool.query(
      `SELECT * FROM payment_orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [user.id]
    ),
  ]);

  const orders = ordersRes.rows.map((r) => serializeOrderForCustomer(normalizeOrderRow(r)));

  return NextResponse.json({
    ok: true,
    subscription: {
      planTier: quota.planTier,
      billingCycle: quota.billingCycle || "monthly",
      planStartedAt: quota.planStartedAt || null,
      planExpiresAt: quota.planExpiresAt || null,
      period: quota.period,
      limit: quota.limit,
      used: quota.used,
      bonusRuns: quota.bonusRuns,
      remaining: quota.remaining,
      greenCoins: quota.greenCoins,
      coinsPerCheck: quota.coinsPerCheck,
      adsEnabled: quota.adsEnabled,
      timezone: quota.timezone,
      pricingCurrency: quota.pricingCurrency,
    },
    orders,
  });
}
