import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin, getCurrentUser } from "@/lib/server/auth";
import { DodoEnv, fetchDodoPaymentInvoicePdf } from "@/lib/server/dodo";
import { formatCurrencyAmount, formatPaymentMethodLabel } from "@/lib/payment-format";
import { escapeHtml, normalizeOrderRow } from "@/lib/server/payments";
import { getPublicEmailLogoUrl } from "@/lib/server/email";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ orderRef: string }> }
) {
  const { orderRef } = await context.params;
  const [user, admin] = await Promise.all([getCurrentUser(), getCurrentAdmin()]);
  if (!user && !admin) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(`SELECT * FROM payment_orders WHERE order_ref = $1 LIMIT 1`, [
    orderRef,
  ]);
  if (res.rows.length === 0) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  const order = normalizeOrderRow(res.rows[0]);
  if (!admin && user && order.user_id !== user.id) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  if (order.status !== "succeeded" && order.status !== "refunded") {
    return NextResponse.json(
      { error: "Invoices are available only for completed payments." },
      { status: 400 }
    );
  }

  if (order.gateway === "dodo" && order.dodo_payment_id) {
    const env: DodoEnv = order.gateway_env === "live_mode" ? "live_mode" : "test_mode";
    const pdf = await fetchDodoPaymentInvoicePdf(env, order.dodo_payment_id);
    if (pdf.ok && pdf.buffer) {
      return new NextResponse(pdf.buffer, {
        status: 200,
        headers: {
          "Content-Type": pdf.contentType || "application/pdf",
          "Content-Disposition": `inline; filename="Prepress-Invoice-${order.order_ref.replace(/[^A-Za-z0-9_-]/g, "")}.pdf"`,
          "Cache-Control": "private, max-age=300",
        },
      });
    }
  }

  const paidDate = order.paid_at
    ? new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeStyle: "short" }).format(
        new Date(order.paid_at)
      )
    : new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(new Date(order.created_at));
  const expDate = order.plan_expires_at
    ? new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(new Date(order.plan_expires_at))
    : "—";

  const safeRef = escapeHtml(order.order_ref);
  const safeName = escapeHtml(order.customer_name);
  const safeEmail = escapeHtml(order.user_email);
  const safeMethod = escapeHtml(formatPaymentMethodLabel(order));
  const safeTxnId = escapeHtml(order.dodo_payment_id || order.order_ref);
  const safePromo = escapeHtml(order.promo_code);
  const logoUrl = escapeHtml(getPublicEmailLogoUrl());

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Prepress Receipt — ${safeRef}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f7faf5; color: #1d352a; margin: 0; padding: 32px 16px; }
    .card { max-width: 640px; margin: 0 auto; background: #fff; border: 1px solid #dce7d8; border-radius: 20px; overflow: hidden; box-shadow: 0 4px 24px rgba(29,53,42,0.06); }
    .top { background: #16a34a; color: #fff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; }
    .body { padding: 28px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 22px; font-size: 13px; }
    .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: 0.06em; color: #52685d; font-weight: 700; }
    .val { font-weight: 700; margin-top: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 12px; }
    td { padding: 10px 0; border-bottom: 1px solid #edf3eb; }
    td:last-child { text-align: right; font-weight: 700; }
    .total td { border-bottom: none; font-size: 16px; color: #15803d; padding-top: 14px; }
    .hint { margin-top: 20px; font-size: 12px; color: #52685d; }
    @media print { body { background: #fff; padding: 0; } .card { box-shadow: none; border: none; } .hint { display: none; } }
  </style>
</head>
<body>
  <div class="card">
    <div class="top">
      <div style="display:flex;align-items:center;gap:12px;">
        <img src="${logoUrl}" width="40" height="40" alt="Prepress" style="display:block;width:40px;height:40px;background:#fff;padding:3px;border-radius:10px;" />
        <div>
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">Prepress Billing Receipt</div>
          <div style="font-size:22px;font-weight:800;margin-top:4px;">${safeRef}</div>
        </div>
      </div>
      <div style="text-align:right;font-size:12px;font-weight:700;">Status: ${escapeHtml(order.status.toUpperCase())}</div>
    </div>
    <div class="body">
      <div class="meta">
        <div><div class="lbl">Billed To</div><div class="val">${safeName}</div><div style="color:#52685d;">${safeEmail}</div></div>
        <div><div class="lbl">Payment Date</div><div class="val">${escapeHtml(paidDate)}</div><div style="color:#52685d;">Valid until: ${escapeHtml(expDate)}</div></div>
        <div><div class="lbl">Payment Method</div><div class="val">${safeMethod}</div></div>
        <div><div class="lbl">Transaction ID</div><div class="val" style="font-family:monospace;">${safeTxnId}</div></div>
      </div>
      <table>
        <tr><td>Prepress ${order.plan_tier === "business" ? "Business" : "Pro"} Plan (${order.billing_cycle === "yearly" ? "Yearly — 12 Months, No Autopay" : "Monthly — 30 Days, No Autopay"})</td><td>${escapeHtml(formatCurrencyAmount(order.base_amount, order.currency))}</td></tr>
        ${(order.upgrade_credit ?? 0) > 0 ? `<tr><td>Active Plan Upgrade Credit</td><td>−${escapeHtml(formatCurrencyAmount(order.upgrade_credit, order.currency))}</td></tr>` : ""}
        ${order.promo_discount > 0 ? `<tr><td>Promo Code (${safePromo})</td><td>−${escapeHtml(formatCurrencyAmount(order.promo_discount, order.currency))}</td></tr>` : ""}
        ${order.coins_discount > 0 ? `<tr><td>Green Coins Discount (${order.coins_used} coins)</td><td>−${escapeHtml(formatCurrencyAmount(order.coins_discount, order.currency))}</td></tr>` : ""}
        <tr class="total"><td>Total Paid</td><td>${escapeHtml(formatCurrencyAmount(order.final_amount, order.currency))}</td></tr>
      </table>
      <p class="hint">Use Ctrl+P / Cmd+P in your browser to save or print a PDF copy of this receipt.</p>
    </div>
  </div>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy":
        "default-src 'none'; img-src 'self' https://tryprepress.xyz data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      "Cache-Control": "private, max-age=300",
    },
  });
}
