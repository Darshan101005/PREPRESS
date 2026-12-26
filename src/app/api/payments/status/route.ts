import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin, getCurrentUser } from "@/lib/server/auth";
import {
  normalizeOrderRow,
  serializeOrderForCustomer,
  syncOrderWithDodo,
} from "@/lib/server/payments";

export async function GET(req: NextRequest) {
  const orderRef = (req.nextUrl.searchParams.get("order") || "").trim();
  const wasCancelled = req.nextUrl.searchParams.get("cancelled") === "1";

  if (!orderRef) {
    return NextResponse.json({ error: "Missing order reference." }, { status: 400 });
  }

  const [user, admin] = await Promise.all([getCurrentUser(), getCurrentAdmin()]);
  if (!user && !admin) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureSchema();
  const pool = getPool();
  const lookup = await pool.query(`SELECT * FROM payment_orders WHERE order_ref = $1 LIMIT 1`, [
    orderRef,
  ]);

  if (lookup.rows.length === 0) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const existing = normalizeOrderRow(lookup.rows[0]);
  if (!admin && user && existing.user_id !== user.id) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const synced = (await syncOrderWithDodo(orderRef)) || existing;
  const isAdminViewer = Boolean(admin);

  if (isAdminViewer) {
    return NextResponse.json({
      ok: true,
      order: {
        ...synced,
        cancelledReturn: wasCancelled && synced.status === "pending",
      },
    });
  }

  const customerOrder = serializeOrderForCustomer(synced);
  return NextResponse.json({
    ok: true,
    order: {
      ...customerOrder,
      cancelledReturn: wasCancelled && customerOrder.status === "pending",
      customerMessage:
        wasCancelled && customerOrder.status === "pending"
          ? "Checkout was closed before payment completed. Any held Green Coins will be released automatically once the 30-minute checkout window closes."
          : customerOrder.customerMessage,
    },
  });
}
