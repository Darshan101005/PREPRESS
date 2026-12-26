import crypto from "crypto";
import type { NextRequest } from "next/server";
import { ensureSchema, getPool } from "./db";
import {
  DodoEnv,
  DodoPaymentObject,
  getDodoCheckoutSession,
  getDodoPayment,
} from "./dodo";
import { getPublicEmailLogoUrl, sendTransactionalEmail } from "./email";
import {
  formatCurrencyAmount,
  formatPaymentMethodLabel,
  mapCustomerSafeError,
  PaymentOrderStatus,
  PaymentOrderSummary,
} from "../payment-format";

function toIsoOrNull(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return Number.isNaN(val.getTime()) ? null : val.toISOString();
  const d = new Date(String(val));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function escapeHtml(raw: string | null | undefined): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function generateOrderRef(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PP-${y}${m}${d}-${rand}`;
}

function subunitsToMajor(val?: number | null): number | null {
  if (typeof val !== "number" || !Number.isFinite(val)) return null;
  return Math.round(val) / 100;
}

export function mapDodoStatusToOrderStatus(
  rawStatus?: string | null,
  eventType?: string | null
): PaymentOrderStatus {
  const et = (eventType || "").toLowerCase();
  if (et === "payment.succeeded") return "succeeded";
  if (et === "payment.failed") return "failed";
  if (et === "payment.cancelled") return "cancelled";
  if (et === "payment.processing") return "processing";
  if (et === "refund.succeeded") return "refunded";

  const st = (rawStatus || "").toLowerCase();
  if (st === "succeeded" || st === "paid" || st === "completed") return "succeeded";
  if (st === "processing" || st === "requires_capture" || st === "requires_customer_action") {
    return "processing";
  }
  if (st === "failed") return "failed";
  if (st === "cancelled" || st === "canceled") return "cancelled";
  if (st === "refunded") return "refunded";
  return "pending";
}

export function serializeOrderForCustomer(order: PaymentOrderSummary) {
  const showFailureMsg =
    order.status === "failed" || order.status === "cancelled" || order.status === "expired";
  return {
    id: order.id,
    order_ref: order.order_ref,
    user_id: order.user_id,
    user_email: order.user_email,
    customer_name: order.customer_name,
    plan_tier: order.plan_tier,
    billing_cycle: order.billing_cycle,
    currency: order.currency,
    base_amount: order.base_amount,
    upgrade_credit: order.upgrade_credit ?? 0,
    promo_code: order.promo_code,
    promo_discount: order.promo_discount,
    coins_used: order.coins_used,
    coins_discount: order.coins_discount,
    coins_status: order.coins_status,
    final_amount: order.final_amount,
    tax_amount: order.tax_amount,
    settlement_amount: null,
    settlement_currency: null,
    status: order.status,
    status_reason: null,
    error_code: null,
    gateway: order.gateway,
    gateway_env: order.gateway_env,
    dodo_payment_id:
      order.status === "succeeded" || order.status === "refunded" ? order.dodo_payment_id : null,
    dodo_invoice_id:
      order.status === "succeeded" || order.status === "refunded" ? order.dodo_invoice_id : null,
    checkout_url:
      order.status === "pending" && !order.dodo_payment_id ? order.checkout_url || null : null,
    payment_method: order.payment_method,
    payment_method_type: order.payment_method_type,
    payment_provider: null,
    card_network: order.card_network,
    card_last_four: order.card_last_four,
    card_type: order.card_type,
    card_exp_month: order.card_exp_month,
    card_exp_year: order.card_exp_year,
    card_holder_name: null,
    card_issuing_country: null,
    billing_city: null,
    billing_state: null,
    billing_country: null,
    billing_zipcode: null,
    plan_activated_at: order.plan_activated_at,
    plan_expires_at: order.plan_expires_at,
    expires_at: order.expires_at,
    paid_at: order.paid_at,
    refund_id: order.status === "refunded" ? order.refund_id : null,
    refund_status: order.status === "refunded" ? order.refund_status : null,
    refunded_at: order.refunded_at,
    created_at: order.created_at,
    updated_at: order.updated_at,
    customerMessage: showFailureMsg ? mapCustomerSafeError(order.error_code, null) : null,
  };
}

function buildReceiptEmailHtml(params: {
  name: string;
  orderRef: string;
  planName: string;
  billingCycle: string;
  amountText: string;
  paymentMethod: string;
  expiresDate: string;
  invoiceLink: string;
}): string {
  const logoUrl = getPublicEmailLogoUrl();
  return `<!DOCTYPE html>
<html>
<body style="margin:0;padding:24px;background:#f7faf5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1d352a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #dce7d8;border-radius:16px;overflow:hidden;">
    <div style="padding:20px 24px;background:#16a34a;color:#ffffff;">
      <table role="presentation" cellpadding="0" cellspacing="0">
        <tr>
          <td style="vertical-align:middle;padding-right:12px;">
            <img src="${escapeHtml(logoUrl)}" width="38" height="38" alt="Prepress" style="display:block;width:38px;height:38px;background:#ffffff;padding:3px;border-radius:10px;border:0;" />
          </td>
          <td style="vertical-align:middle;">
            <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">Prepress Billing Receipt</div>
            <div style="font-size:22px;font-weight:800;margin-top:2px;">Payment Confirmed</div>
          </td>
        </tr>
      </table>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 14px;">Hi ${escapeHtml(params.name)},</p>
      <p style="margin:0 0 18px;">Your <strong>${escapeHtml(params.planName)} (${escapeHtml(params.billingCycle)})</strong> plan is now active. There is no autopay or recurring billing.</p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
        <tr><td style="padding:8px 0;border-bottom:1px solid #edf3eb;color:#52685d;">Order Reference</td><td style="padding:8px 0;border-bottom:1px solid #edf3eb;text-align:right;font-family:monospace;font-weight:700;">${escapeHtml(params.orderRef)}</td></tr>
        <tr><td style="padding:8px 0;border-bottom:1px solid #edf3eb;color:#52685d;">Amount Paid</td><td style="padding:8px 0;border-bottom:1px solid #edf3eb;text-align:right;font-weight:800;color:#15803d;">${escapeHtml(params.amountText)}</td></tr>
        <tr><td style="padding:8px 0;border-bottom:1px solid #edf3eb;color:#52685d;">Payment Method</td><td style="padding:8px 0;border-bottom:1px solid #edf3eb;text-align:right;font-weight:600;">${escapeHtml(params.paymentMethod)}</td></tr>
        <tr><td style="padding:8px 0;color:#52685d;">Valid Until</td><td style="padding:8px 0;text-align:right;font-weight:600;">${escapeHtml(params.expiresDate)}</td></tr>
      </table>
      <a href="${escapeHtml(params.invoiceLink)}" style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;font-weight:700;padding:10px 18px;border-radius:999px;font-size:13px;">Download Receipt / View Plan</a>
    </div>
  </div>
</body>
</html>`;
}

export interface ActivePendingOrderInfo {
  orderRef: string;
  planTier: "pro" | "business";
  billingCycle: "monthly" | "yearly";
  finalAmount: number;
  currency: "INR" | "USD";
  status: "pending" | "processing";
  expiresAt: string | null;
  checkoutUrl: string | null;
}

export async function getActivePendingOrderForUser(
  userId: string,
  syncLiveWithGateway = false
): Promise<ActivePendingOrderInfo | null> {
  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(
    `SELECT order_ref, plan_tier, billing_cycle, final_amount, currency, status, expires_at, checkout_url, dodo_payment_id
     FROM payment_orders
     WHERE user_id = $1 AND status IN ('pending', 'processing')
     ORDER BY created_at DESC
     LIMIT 5`,
    [userId]
  );

  for (const row of res.rows) {
    const ref = String(row.order_ref);
    const expIso = toIsoOrNull(row.expires_at);
    const isExpired = Boolean(expIso && Date.now() >= Date.parse(expIso));

    if (isExpired || syncLiveWithGateway) {
      const synced = await syncOrderWithDodo(ref).catch(() => null);
      if (synced && synced.status !== "pending" && synced.status !== "processing") {
        continue;
      }
      if (synced) {
        return {
          orderRef: synced.order_ref,
          planTier: synced.plan_tier,
          billingCycle: synced.billing_cycle,
          finalAmount: synced.final_amount,
          currency: synced.currency,
          status: synced.status === "processing" ? "processing" : "pending",
          expiresAt: synced.expires_at,
          checkoutUrl:
            synced.status === "pending" && !synced.dodo_payment_id ? synced.checkout_url || null : null,
        };
      }
    }

    return {
      orderRef: ref,
      planTier: row.plan_tier === "business" ? "business" : "pro",
      billingCycle: row.billing_cycle === "yearly" ? "yearly" : "monthly",
      finalAmount: Number(row.final_amount || 0),
      currency: row.currency === "USD" ? "USD" : "INR",
      status: row.status === "processing" ? "processing" : "pending",
      expiresAt: expIso,
      checkoutUrl:
        row.status === "pending" && !row.dodo_payment_id && row.checkout_url
          ? String(row.checkout_url)
          : null,
    };
  }

  return null;
}

export async function releaseExpiredPendingOrdersForUser(userId: string): Promise<void> {
  await ensureSchema();
  const pool = getPool();
  const staleRes = await pool.query(
    `SELECT order_ref FROM payment_orders
     WHERE user_id = $1
       AND status IN ('pending', 'processing')
       AND expires_at IS NOT NULL
       AND expires_at <= now()
     LIMIT 10`,
    [userId]
  );
  for (const row of staleRes.rows) {
    await syncOrderWithDodo(String(row.order_ref)).catch(() => null);
  }
}

export interface ReconcileResult {
  order: PaymentOrderSummary | null;
  notFound?: boolean;
  envMismatch?: boolean;
  duplicateWebhook?: boolean;
}

export async function reconcileOrderState(params: {
  orderRef?: string | null;
  dodoSessionId?: string | null;
  dodoPaymentId?: string | null;
  expectedGatewayEnv?: DodoEnv | null;
  isAdminManual?: boolean;
  targetStatus: PaymentOrderStatus;
  dodoPayment?: DodoPaymentObject | null;
  refundInfo?: {
    refundId?: string | null;
    status?: string | null;
    amountSubunits?: number | null;
  } | null;
  statusReason?: string | null;
  webhookId?: string | null;
  eventType?: string | null;
  rawPayload?: unknown;
  req?: NextRequest | Request;
}): Promise<ReconcileResult> {
  await ensureSchema();
  const pool = getPool();
  const client = await pool.connect();

  let sendEmailData: {
    to: string;
    name: string;
    orderRef: string;
    planName: string;
    billingCycle: string;
    amountText: string;
    paymentMethod: string;
    expiresDate: string;
  } | null = null;

  try {
    await client.query("BEGIN");

    let orderRes: { rows: Record<string, unknown>[] } | null = null;
    if (params.orderRef) {
      orderRes = await client.query(
        `SELECT * FROM payment_orders WHERE order_ref = $1 FOR UPDATE`,
        [params.orderRef]
      );
    }
    if ((!orderRes || orderRes.rows.length === 0) && params.dodoPaymentId) {
      orderRes = await client.query(
        `SELECT * FROM payment_orders WHERE dodo_payment_id = $1 FOR UPDATE`,
        [params.dodoPaymentId]
      );
    }
    if ((!orderRes || orderRes.rows.length === 0) && params.dodoSessionId) {
      orderRes = await client.query(
        `SELECT * FROM payment_orders WHERE dodo_session_id = $1 FOR UPDATE`,
        [params.dodoSessionId]
      );
    }

    if (!orderRes || orderRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return { order: null, notFound: true };
    }

    const order = orderRes.rows[0];

    if (params.expectedGatewayEnv && String(order.gateway_env) !== params.expectedGatewayEnv) {
      await client.query("ROLLBACK");
      return { order: null, envMismatch: true };
    }

    if (params.webhookId) {
      const dup = await client.query(
        `INSERT INTO webhook_events (webhook_id, event_type, payment_id, order_ref)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (webhook_id) DO NOTHING
         RETURNING webhook_id`,
        [
          params.webhookId,
          params.eventType || "unknown",
          params.dodoPaymentId || params.dodoPayment?.payment_id || null,
          String(order.order_ref),
        ]
      );
      if (dup.rows.length === 0) {
        await client.query("COMMIT");
        return { order: normalizeOrderRow(order), duplicateWebhook: true };
      }
    }

    const currentStatus = String(order.status) as PaymentOrderStatus;
    const p = params.dodoPayment;

    if (
      currentStatus === "refunded" ||
      (currentStatus === "succeeded" && params.targetStatus !== "refunded")
    ) {
      await client.query("COMMIT");
      return { order: normalizeOrderRow(order) };
    }

    let nextStatus: PaymentOrderStatus = params.targetStatus;
    let overrideErrorCode: string | null = null;
    let overrideErrorMessage: string | null = null;

    if (
      nextStatus === "succeeded" &&
      String(order.gateway) === "dodo" &&
      !params.isAdminManual
    ) {
      const expectedSubunits = Math.round(Number(order.final_amount) * 100);
      const paidCurrency = (p?.currency || "").trim().toUpperCase();
      const paidTotal = typeof p?.total_amount === "number" ? p.total_amount : null;

      if (
        !p ||
        paidCurrency !== String(order.currency).toUpperCase() ||
        paidTotal == null ||
        paidTotal < expectedSubunits - 2
      ) {
        nextStatus = "failed";
        overrideErrorCode = "AMOUNT_OR_CURRENCY_MISMATCH";
        overrideErrorMessage = `Expected ${order.currency} ${expectedSubunits} subunits, received ${paidCurrency || "unknown"} ${paidTotal ?? "null"}.`;
      }
    }

    const refundObj =
      params.refundInfo ||
      (Array.isArray(p?.refunds) && p.refunds.length > 0
        ? {
            refundId: p.refunds[0]?.refund_id || null,
            status: p.refunds[0]?.status || null,
            amountSubunits: p.refunds[0]?.amount ?? null,
          }
        : null);

    const taxMajor = subunitsToMajor(p?.tax);
    const settlementMajor = subunitsToMajor(p?.settlement_amount);

    let nextCoinsStatus = String(order.coins_status || "none");
    let nextPromoRecorded = Boolean(order.promo_usage_recorded);
    let planActivatedAt: string | null = toIsoOrNull(order.plan_activated_at);
    let planExpiresAt: string | null = toIsoOrNull(order.plan_expires_at);
    let paidAt: string | null = toIsoOrNull(order.paid_at);
    let refundedAt: string | null = toIsoOrNull(order.refunded_at);

    if (nextStatus === "succeeded" && currentStatus !== "succeeded") {
      const now = new Date();
      const userRes = await client.query(
        `SELECT id, plan_tier, billing_cycle, plan_expires_at, green_coins, monthly_runs_used FROM users WHERE id = $1 FOR UPDATE`,
        [order.user_id]
      );
      const userRow = userRes.rows[0];
      const durationDays = order.billing_cycle === "yearly" ? 365 : 30;
      const upgradeCreditUsed = Number(order.upgrade_credit || 0);
      const userHasActivePaid =
        userRow &&
        (userRow.plan_tier === "pro" || userRow.plan_tier === "business") &&
        userRow.plan_expires_at &&
        Date.parse(String(userRow.plan_expires_at)) > now.getTime();
      const isEarlyRenewal =
        upgradeCreditUsed <= 0 &&
        userHasActivePaid &&
        userRow.plan_tier === order.plan_tier &&
        (userRow.billing_cycle === "yearly" ? "yearly" : "monthly") === order.billing_cycle;
      const isSameTierCycleUpgrade =
        userHasActivePaid &&
        userRow.plan_tier === order.plan_tier &&
        (userRow.billing_cycle === "yearly" ? "yearly" : "monthly") !== order.billing_cycle;

      let baseDate = now;
      if (isEarlyRenewal && userRow?.plan_expires_at) {
        baseDate = new Date(String(userRow.plan_expires_at));
      }

      const expDate = new Date(baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000);
      planActivatedAt = now.toISOString();
      planExpiresAt = expDate.toISOString();
      paidAt = now.toISOString();

      await client.query(
        `UPDATE users
         SET plan_tier = $2,
             billing_cycle = $3,
             monthly_runs_used = CASE WHEN $7 THEN monthly_runs_used ELSE 0 END,
             monthly_cycle_start = CASE WHEN $7 THEN monthly_cycle_start ELSE now() END,
             plan_started_at = $4,
             plan_expires_at = $5,
             active_order_ref = $6,
             updated_at = now()
         WHERE id = $1`,
        [
          order.user_id,
          order.plan_tier,
          order.billing_cycle,
          planActivatedAt,
          planExpiresAt,
          order.order_ref,
          isSameTierCycleUpgrade,
        ]
      );

      const coinsUsed = Number(order.coins_used || 0);
      if (coinsUsed > 0 && nextCoinsStatus === "held") {
        nextCoinsStatus = "consumed";
      } else if (coinsUsed > 0 && nextCoinsStatus === "refunded") {
        const reclaimUpd = await client.query(
          `UPDATE users
           SET green_coins = GREATEST(0, green_coins - $2), updated_at = now()
           WHERE id = $1
           RETURNING green_coins`,
          [order.user_id, coinsUsed]
        );
        const balAfter = Number(reclaimUpd.rows[0]?.green_coins || 0);
        await client.query(
          `INSERT INTO coin_ledger (user_id, delta, balance_after, reason, tool_slug, description)
           VALUES ($1, $2, $3, 'checkout_reclaim', 'billing', $4)`,
          [
            order.user_id,
            -coinsUsed,
            balAfter,
            `Reclaimed ${coinsUsed} Green Coins after late confirmation of order ${order.order_ref}`,
          ]
        );
        nextCoinsStatus = "consumed";
      }

      if (order.promo_code && !nextPromoRecorded) {
        await client.query(
          `UPDATE promo_codes SET used_count = used_count + 1, updated_at = now() WHERE lower(code) = lower($1)`,
          [order.promo_code]
        );
        nextPromoRecorded = true;
      }

      sendEmailData = {
        to: String(order.user_email),
        name: String(order.customer_name),
        orderRef: String(order.order_ref),
        planName: order.plan_tier === "business" ? "Business" : "Pro",
        billingCycle: order.billing_cycle === "yearly" ? "Yearly" : "Monthly",
        amountText: formatCurrencyAmount(Number(order.final_amount), String(order.currency)),
        paymentMethod: formatPaymentMethodLabel({
          gateway: String(order.gateway),
          payment_method: p?.payment_method || (order.payment_method as string | null),
          payment_method_type: p?.payment_method_type || (order.payment_method_type as string | null),
          card_network: p?.card_network || (order.card_network as string | null),
          card_last_four: p?.card_last_four || (order.card_last_four as string | null),
          card_type: p?.card_type || (order.card_type as string | null),
        }),
        expiresDate: new Intl.DateTimeFormat("en-US", {
          dateStyle: "medium",
        }).format(expDate),
      };
    } else if (
      (nextStatus === "failed" || nextStatus === "cancelled" || nextStatus === "expired") &&
      Number(order.coins_used || 0) > 0 &&
      nextCoinsStatus === "held"
    ) {
      const coinsToReturn = Number(order.coins_used);
      const uUpd = await client.query(
        `UPDATE users SET green_coins = green_coins + $2, updated_at = now() WHERE id = $1 RETURNING green_coins`,
        [order.user_id, coinsToReturn]
      );
      const balAfter = Number(uUpd.rows[0]?.green_coins || 0);
      await client.query(
        `INSERT INTO coin_ledger (user_id, delta, balance_after, reason, tool_slug, description)
         VALUES ($1, $2, $3, 'checkout_refund', 'billing', $4)`,
        [
          order.user_id,
          coinsToReturn,
          balAfter,
          `Returned ${coinsToReturn} Green Coins (${nextStatus} order ${order.order_ref})`,
        ]
      );
      nextCoinsStatus = "refunded";
    } else if (nextStatus === "refunded") {
      const expectedSubunits = Math.round(Number(order.final_amount) * 100);
      const refundedSubunits = refundObj?.amountSubunits ?? null;
      const isFullRefund =
        params.isAdminManual ||
        refundedSubunits == null ||
        refundedSubunits >= expectedSubunits - 2;

      refundedAt = new Date().toISOString();
      if (isFullRefund) {
        await client.query(
          `UPDATE users
           SET plan_tier = 'free',
               billing_cycle = 'monthly',
               monthly_runs_used = 0,
               plan_expires_at = NULL,
               active_order_ref = NULL,
               updated_at = now()
           WHERE id = $1 AND active_order_ref = $2`,
          [order.user_id, order.order_ref]
        );
      } else {
        nextStatus = currentStatus;
      }
    }

    const updatedRes = await client.query(
      `UPDATE payment_orders
       SET status = $2,
           status_reason = CASE WHEN $2 = 'succeeded' THEN NULL ELSE COALESCE($3, status_reason) END,
           error_code = CASE WHEN $2 = 'succeeded' THEN NULL ELSE COALESCE($4, error_code) END,
           error_message = CASE WHEN $2 = 'succeeded' THEN NULL ELSE COALESCE($5, error_message) END,
           dodo_payment_id = COALESCE($6, dodo_payment_id),
           dodo_session_id = COALESCE($7, dodo_session_id),
           dodo_customer_id = COALESCE($8, dodo_customer_id),
           dodo_invoice_id = COALESCE($9, dodo_invoice_id),
           dodo_invoice_url = COALESCE($10, dodo_invoice_url),
           payment_method = COALESCE($11, payment_method),
           payment_method_type = COALESCE($12, payment_method_type),
           payment_provider = COALESCE($13, payment_provider),
           card_network = COALESCE($14, card_network),
           card_last_four = COALESCE($15, card_last_four),
           card_type = COALESCE($16, card_type),
           card_exp_month = COALESCE($17, card_exp_month),
           card_exp_year = COALESCE($18, card_exp_year),
           card_holder_name = COALESCE($19, card_holder_name),
           card_issuing_country = COALESCE($20, card_issuing_country),
           billing_city = COALESCE($21, billing_city),
           billing_state = COALESCE($22, billing_state),
           billing_country = COALESCE($23, billing_country),
           billing_zipcode = COALESCE($24, billing_zipcode),
           tax_amount = COALESCE($25, tax_amount),
           settlement_amount = COALESCE($26, settlement_amount),
           settlement_currency = COALESCE($27, settlement_currency),
           coins_status = $28,
           promo_usage_recorded = $29,
           plan_activated_at = COALESCE($30, plan_activated_at),
           plan_expires_at = COALESCE($31, plan_expires_at),
           paid_at = COALESCE($32, paid_at),
           refund_id = COALESCE($33, refund_id),
           refund_status = COALESCE($34, refund_status),
           refunded_at = COALESCE($35, refunded_at),
           raw_payload = COALESCE($36::jsonb, raw_payload),
           updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [
        order.id,
        nextStatus,
        params.statusReason || null,
        overrideErrorCode || p?.error_code || null,
        overrideErrorMessage || p?.error_message || null,
        p?.payment_id || params.dodoPaymentId || null,
        p?.checkout_session_id || params.dodoSessionId || null,
        p?.customer?.customer_id || null,
        p?.invoice_id || null,
        p?.invoice_url || null,
        p?.payment_method || null,
        p?.payment_method_type || null,
        p?.payment_provider || null,
        p?.card_network || null,
        p?.card_last_four || null,
        p?.card_type || null,
        p?.card_exp_month || null,
        p?.card_exp_year || null,
        p?.card_holder_name || null,
        p?.card_issuing_country || null,
        p?.billing?.city || null,
        p?.billing?.state || null,
        p?.billing?.country || null,
        p?.billing?.zipcode || null,
        taxMajor,
        settlementMajor,
        p?.settlement_currency || null,
        nextCoinsStatus,
        nextPromoRecorded,
        planActivatedAt,
        planExpiresAt,
        paidAt,
        refundObj?.refundId || null,
        refundObj?.status || null,
        refundedAt,
        params.rawPayload ? JSON.stringify(params.rawPayload) : null,
      ]
    );

    await client.query("COMMIT");

    if (sendEmailData) {
      const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://tryprepress.xyz").replace(/\/$/, "");
      void sendTransactionalEmail({
        to: sendEmailData.to,
        subject: `Prepress Receipt — ${sendEmailData.planName} (${sendEmailData.orderRef})`,
        html: buildReceiptEmailHtml({
          ...sendEmailData,
          invoiceLink: `${appUrl}/profile?tab=subscription`,
        }),
      });
    }

    return { order: normalizeOrderRow(updatedRes.rows[0]) };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function syncOrderWithDodo(orderRef: string): Promise<PaymentOrderSummary | null> {
  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(`SELECT * FROM payment_orders WHERE order_ref = $1 LIMIT 1`, [
    orderRef,
  ]);
  if (res.rows.length === 0) return null;
  const order = res.rows[0];

  if (
    order.gateway !== "dodo" ||
    order.status === "succeeded" ||
    order.status === "refunded"
  ) {
    return normalizeOrderRow(order);
  }

  const env: DodoEnv = order.gateway_env === "live_mode" ? "live_mode" : "test_mode";
  let paymentId: string | null = order.dodo_payment_id || null;
  let sessionStatus: string | null = null;

  if (order.dodo_session_id) {
    const sess = await getDodoCheckoutSession(env, order.dodo_session_id);
    if (sess) {
      if (sess.payment_id) paymentId = sess.payment_id;
      sessionStatus = sess.payment_status;
    }
  }

  if (paymentId) {
    const paymentObj = await getDodoPayment(env, paymentId);
    if (paymentObj) {
      const mapped = mapDodoStatusToOrderStatus(paymentObj.status || sessionStatus);
      const reconciled = await reconcileOrderState({
        orderRef,
        dodoSessionId: order.dodo_session_id,
        dodoPaymentId: paymentId,
        expectedGatewayEnv: env,
        targetStatus: mapped,
        dodoPayment: paymentObj,
        rawPayload: paymentObj,
      });
      return reconciled.order || normalizeOrderRow(order);
    }
  }

  if (sessionStatus) {
    const mapped = mapDodoStatusToOrderStatus(sessionStatus);
    if (mapped !== order.status && mapped !== "succeeded") {
      const reconciled = await reconcileOrderState({
        orderRef,
        dodoSessionId: order.dodo_session_id,
        expectedGatewayEnv: env,
        targetStatus: mapped,
      });
      if (reconciled.order) return reconciled.order;
    }
  }

  if (
    (order.status === "pending" || order.status === "processing") &&
    order.expires_at &&
    Date.now() >= Date.parse(order.expires_at)
  ) {
    const expired = await reconcileOrderState({
      orderRef,
      expectedGatewayEnv: env,
      targetStatus: "expired",
      statusReason: "Checkout session expired after 30 minutes without payment completion.",
    });
    if (expired.order) return expired.order;
  }

  return normalizeOrderRow(order);
}

export function normalizeOrderRow(row: Record<string, unknown>): PaymentOrderSummary {
  return {
    id: String(row.id),
    order_ref: String(row.order_ref),
    user_id: String(row.user_id),
    user_email: String(row.user_email),
    customer_name: String(row.customer_name),
    plan_tier: row.plan_tier === "business" ? "business" : "pro",
    billing_cycle: row.billing_cycle === "yearly" ? "yearly" : "monthly",
    currency: row.currency === "USD" ? "USD" : "INR",
    base_amount: Number(row.base_amount || 0),
    upgrade_credit: Number(row.upgrade_credit || 0),
    promo_code: row.promo_code ? String(row.promo_code) : null,
    promo_discount: Number(row.promo_discount || 0),
    coins_used: Number(row.coins_used || 0),
    coins_discount: Number(row.coins_discount || 0),
    coins_status: String(row.coins_status || "none"),
    final_amount: Number(row.final_amount || 0),
    tax_amount: row.tax_amount != null ? Number(row.tax_amount) : null,
    settlement_amount: row.settlement_amount != null ? Number(row.settlement_amount) : null,
    settlement_currency: row.settlement_currency ? String(row.settlement_currency) : null,
    status: String(row.status || "pending") as PaymentOrderStatus,
    status_reason: row.status_reason ? String(row.status_reason) : null,
    error_code: row.error_code ? String(row.error_code) : null,
    error_message: row.error_message ? String(row.error_message) : null,
    gateway: String(row.gateway || "dodo"),
    gateway_env: String(row.gateway_env || "test_mode"),
    dodo_session_id: row.dodo_session_id ? String(row.dodo_session_id) : null,
    dodo_payment_id: row.dodo_payment_id ? String(row.dodo_payment_id) : null,
    dodo_customer_id: row.dodo_customer_id ? String(row.dodo_customer_id) : null,
    dodo_invoice_id: row.dodo_invoice_id ? String(row.dodo_invoice_id) : null,
    dodo_invoice_url: row.dodo_invoice_url ? String(row.dodo_invoice_url) : null,
    checkout_url: row.checkout_url ? String(row.checkout_url) : null,
    payment_method: row.payment_method ? String(row.payment_method) : null,
    payment_method_type: row.payment_method_type ? String(row.payment_method_type) : null,
    payment_provider: row.payment_provider ? String(row.payment_provider) : null,
    card_network: row.card_network ? String(row.card_network) : null,
    card_last_four: row.card_last_four ? String(row.card_last_four) : null,
    card_type: row.card_type ? String(row.card_type) : null,
    card_exp_month: row.card_exp_month ? String(row.card_exp_month) : null,
    card_exp_year: row.card_exp_year ? String(row.card_exp_year) : null,
    card_holder_name: row.card_holder_name ? String(row.card_holder_name) : null,
    card_issuing_country: row.card_issuing_country ? String(row.card_issuing_country) : null,
    billing_city: row.billing_city ? String(row.billing_city) : null,
    billing_state: row.billing_state ? String(row.billing_state) : null,
    billing_country: row.billing_country ? String(row.billing_country) : null,
    billing_zipcode: row.billing_zipcode ? String(row.billing_zipcode) : null,
    plan_activated_at: toIsoOrNull(row.plan_activated_at),
    plan_expires_at: toIsoOrNull(row.plan_expires_at),
    expires_at: toIsoOrNull(row.expires_at),
    paid_at: toIsoOrNull(row.paid_at),
    refund_id: row.refund_id ? String(row.refund_id) : null,
    refund_status: row.refund_status ? String(row.refund_status) : null,
    refunded_at: toIsoOrNull(row.refunded_at),
    admin_note: row.admin_note ? String(row.admin_note) : null,
    created_at: toIsoOrNull(row.created_at) || new Date().toISOString(),
    updated_at: toIsoOrNull(row.updated_at) || new Date().toISOString(),
  };
}
