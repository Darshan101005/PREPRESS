import { NextRequest, NextResponse } from "next/server";
import {
  DodoPaymentObject,
  getDodoWebhookSecret,
  verifyDodoWebhookSignature,
} from "@/lib/server/dodo";
import { mapDodoStatusToOrderStatus, reconcileOrderState } from "@/lib/server/payments";
import { recordActivityEvent } from "@/lib/server/ip-intel";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const webhookId = req.headers.get("webhook-id");
  const webhookTimestamp = req.headers.get("webhook-timestamp");
  const webhookSignature = req.headers.get("webhook-signature");

  let parsed: {
    type?: string;
    livemode?: unknown;
    data?: DodoPaymentObject & {
      payment_id?: string;
      refund_id?: string;
      amount?: number;
      status?: string;
      metadata?: Record<string, string>;
    };
  };

  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (typeof parsed.livemode !== "boolean") {
    return NextResponse.json({ error: "Missing livemode flag in webhook payload." }, { status: 400 });
  }

  const targetEnv = parsed.livemode ? "live_mode" : "test_mode";
  const secret = getDodoWebhookSecret(targetEnv);
  if (!secret) {
    return NextResponse.json(
      { error: `Webhook signing secret is not configured for ${targetEnv}.` },
      { status: 503 }
    );
  }

  const valid = verifyDodoWebhookSignature(
    rawBody,
    { webhookId, webhookTimestamp, webhookSignature },
    secret
  );
  if (!valid) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  const eventType = String(parsed.type || "");
  const data = parsed.data;
  if (!data) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const supported = new Set([
    "payment.succeeded",
    "payment.failed",
    "payment.processing",
    "payment.cancelled",
    "refund.succeeded",
  ]);
  if (!supported.has(eventType)) {
    return NextResponse.json({ ok: true, ignored: eventType });
  }

  const orderRef = data.metadata?.order_ref || null;
  const dodoSessionId = data.checkout_session_id || null;
  const dodoPaymentId = data.payment_id || null;
  const targetStatus = mapDodoStatusToOrderStatus(data.status, eventType);

  const result = await reconcileOrderState({
    orderRef,
    dodoSessionId,
    dodoPaymentId,
    expectedGatewayEnv: targetEnv,
    targetStatus,
    dodoPayment: eventType === "refund.succeeded" ? null : data,
    refundInfo:
      eventType === "refund.succeeded"
        ? {
            refundId: data.refund_id || null,
            status: data.status || "succeeded",
            amountSubunits: typeof data.amount === "number" ? data.amount : null,
          }
        : null,
    statusReason:
      eventType === "refund.succeeded"
        ? `Refunded via Dodo (${data.refund_id || "webhook"})`
        : null,
    webhookId,
    eventType,
    rawPayload: parsed,
    req,
  });

  if (result.notFound) {
    return NextResponse.json({ error: "Matching order not found yet." }, { status: 404 });
  }
  if (result.envMismatch) {
    return NextResponse.json({ error: "Environment mismatch rejected." }, { status: 400 });
  }

  const reconciled = result.order;
  if (reconciled && !result.duplicateWebhook) {
    void recordActivityEvent({
      req,
      userId: reconciled.user_id,
      email: reconciled.user_email,
      eventType:
        reconciled.status === "succeeded"
          ? "payment_succeeded"
          : reconciled.status === "refunded"
            ? "payment_refunded"
            : `payment_${reconciled.status}`,
      toolSlug: `${reconciled.plan_tier}_${reconciled.billing_cycle}`,
      path: "/api/webhooks/dodo",
    });
  }

  return NextResponse.json({
    ok: true,
    processed: Boolean(reconciled),
    orderRef: reconciled?.order_ref || orderRef,
    status: reconciled?.status || targetStatus,
  });
}
