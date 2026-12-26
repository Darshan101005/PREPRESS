import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";
import {
  normalizeOrderRow,
  reconcileOrderState,
  syncOrderWithDodo,
} from "@/lib/server/payments";
import type { PaymentOrderStatus } from "@/lib/payment-format";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderRef: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const { orderRef } = await context.params;
  await ensureSchema();
  const pool = getPool();

  const res = await pool.query(`SELECT * FROM payment_orders WHERE order_ref = $1 LIMIT 1`, [
    orderRef,
  ]);
  if (res.rows.length === 0) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }

  const order = normalizeOrderRow(res.rows[0]);
  const userRes = await pool.query(
    `SELECT id, email, name, plan_tier, billing_cycle, monthly_runs_used, plan_started_at, plan_expires_at, green_coins
     FROM users WHERE id = $1 LIMIT 1`,
    [order.user_id]
  );

  return NextResponse.json({
    order,
    user: userRes.rows[0] || null,
  });
}

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ orderRef: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const { orderRef } = await context.params;
  const synced = await syncOrderWithDodo(orderRef);
  if (!synced) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, order: synced });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ orderRef: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const { orderRef } = await context.params;
  const body = (await req.json().catch(() => ({}))) as {
    status?: PaymentOrderStatus;
    adminNote?: string;
  };

  await ensureSchema();
  const pool = getPool();

  if (typeof body.adminNote === "string") {
    await pool.query(
      `UPDATE payment_orders SET admin_note = $2, updated_at = now() WHERE order_ref = $1`,
      [orderRef, body.adminNote.trim().slice(0, 600) || null]
    );
  }

  if (body.status) {
    const allowed: PaymentOrderStatus[] = [
      "succeeded",
      "failed",
      "cancelled",
      "expired",
      "refunded",
    ];
    if (!allowed.includes(body.status)) {
      return NextResponse.json({ error: "Invalid status transition." }, { status: 400 });
    }
    const result = await reconcileOrderState({
      orderRef,
      targetStatus: body.status,
      isAdminManual: true,
      statusReason: `Order updated to ${body.status} by billing support.`,
    });
    if (!result.order) {
      return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, order: result.order });
  }

  const res = await pool.query(`SELECT * FROM payment_orders WHERE order_ref = $1 LIMIT 1`, [
    orderRef,
  ]);
  if (res.rows.length === 0) {
    return NextResponse.json({ error: "Transaction not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true, order: normalizeOrderRow(res.rows[0]) });
}
