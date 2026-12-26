import type { PoolClient } from "pg";
import { ensureSchema, getPool } from "./db";
import { normalizePlanTier, PricingCurrency } from "../plans";
import type { ActivePlanState, BillingCycle } from "../plan-upgrade";

export async function getUserActivePlanState(
  userId: string,
  dbClient?: PoolClient
): Promise<ActivePlanState> {
  if (!dbClient) {
    await ensureSchema();
  }
  const runner = dbClient || getPool();
  const uRes = await runner.query(
    `SELECT plan_tier, billing_cycle, plan_expires_at, active_order_ref
     FROM users WHERE id = $1 LIMIT 1`,
    [userId]
  );

  if (uRes.rows.length === 0) {
    return {
      planTier: "free",
      billingCycle: "monthly",
      planExpiresAt: null,
      activePaidAmount: 0,
      activeBaseAmount: 0,
      activeCurrency: null,
    };
  }

  const row = uRes.rows[0];
  const planTier = normalizePlanTier(row.plan_tier);
  const billingCycle: BillingCycle = row.billing_cycle === "yearly" ? "yearly" : "monthly";
  const planExpiresAt = row.plan_expires_at
    ? row.plan_expires_at instanceof Date
      ? row.plan_expires_at.toISOString()
      : String(row.plan_expires_at)
    : null;

  const isPaidActive =
    (planTier === "pro" || planTier === "business") &&
    (!planExpiresAt || Date.parse(planExpiresAt) > Date.now());

  if (!isPaidActive) {
    return {
      planTier: "free",
      billingCycle: "monthly",
      planExpiresAt: null,
      activePaidAmount: 0,
      activeBaseAmount: 0,
      activeCurrency: null,
    };
  }

  let activePaidAmount = 0;
  let activeBaseAmount = 0;
  let activeCurrency: PricingCurrency | null = null;

  if (row.active_order_ref) {
    const oRes = await runner.query(
      `SELECT final_amount, COALESCE(upgrade_credit, 0) AS upgrade_credit, base_amount, currency
       FROM payment_orders
       WHERE order_ref = $1 AND user_id = $2 AND status = 'succeeded'
       LIMIT 1`,
      [row.active_order_ref, userId]
    );
    if (oRes.rows.length > 0) {
      const o = oRes.rows[0];
      activeBaseAmount = Math.max(0, Number(o.base_amount || 0));
      activePaidAmount = Math.min(
        activeBaseAmount,
        Math.max(0, Number(o.final_amount || 0) + Number(o.upgrade_credit || 0))
      );
      activeCurrency = String(o.currency || "").toUpperCase() === "INR" ? "INR" : "USD";
    }
  }

  return {
    planTier,
    billingCycle,
    planExpiresAt,
    activePaidAmount,
    activeBaseAmount,
    activeCurrency,
  };
}
