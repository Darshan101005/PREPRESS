export type PaymentOrderStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "expired"
  | "refunded";

export interface PaymentOrderSummary {
  id: string;
  order_ref: string;
  user_id: string;
  user_email: string;
  customer_name: string;
  plan_tier: "pro" | "business";
  billing_cycle: "monthly" | "yearly";
  currency: "INR" | "USD";
  base_amount: number;
  upgrade_credit?: number;
  promo_code: string | null;
  promo_discount: number;
  coins_used: number;
  coins_discount: number;
  coins_status: string;
  final_amount: number;
  tax_amount: number | null;
  settlement_amount: number | null;
  settlement_currency: string | null;
  status: PaymentOrderStatus;
  status_reason: string | null;
  error_code: string | null;
  error_message?: string | null;
  gateway: string;
  gateway_env: string;
  dodo_session_id?: string | null;
  dodo_payment_id?: string | null;
  dodo_customer_id?: string | null;
  dodo_invoice_id?: string | null;
  dodo_invoice_url?: string | null;
  checkout_url?: string | null;
  payment_method: string | null;
  payment_method_type: string | null;
  payment_provider: string | null;
  card_network: string | null;
  card_last_four: string | null;
  card_type: string | null;
  card_exp_month: string | null;
  card_exp_year: string | null;
  card_holder_name: string | null;
  card_issuing_country: string | null;
  billing_city: string | null;
  billing_state: string | null;
  billing_country: string | null;
  billing_zipcode: string | null;
  plan_activated_at: string | null;
  plan_expires_at: string | null;
  expires_at: string | null;
  paid_at: string | null;
  refund_id: string | null;
  refund_status: string | null;
  refunded_at: string | null;
  admin_note?: string | null;
  created_at: string;
  updated_at: string;
}

export function formatCurrencyAmount(amount: number | string | null | undefined, currency: string): string {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const cur = (currency || "INR").toUpperCase();
  const symbol = cur === "INR" ? "₹" : cur === "USD" ? "$" : `${cur} `;
  const formatted = Number.isInteger(Number(safe.toFixed(2)))
    ? Math.round(safe).toLocaleString("en-IN")
    : safe.toFixed(2);
  return `${symbol}${formatted}`;
}

export function capitalizeBrand(raw?: string | null): string {
  if (!raw) return "";
  const lower = raw.trim().toLowerCase();
  const map: Record<string, string> = {
    visa: "Visa",
    mastercard: "Mastercard",
    amex: "Amex",
    rupay: "RuPay",
    discover: "Discover",
    diners: "Diners Club",
    jcb: "JCB",
    upi: "UPI",
    upi_collect: "UPI Collect",
    upi_intent: "UPI Intent",
    netbanking: "NetBanking",
    card: "Card",
    credit: "Credit Card",
    debit: "Debit Card",
    apple_pay: "Apple Pay",
    google_pay: "Google Pay",
    promo_waiver: "100% Promo Waiver",
  };
  if (map[lower]) return map[lower];
  return lower
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function formatPaymentMethodLabel(order: Partial<PaymentOrderSummary>): string {
  if (order.gateway === "promo_waiver" || order.payment_method === "promo_waiver") {
    return "100% Promo Waiver";
  }

  const brand = capitalizeBrand(order.card_network);
  const last4 = order.card_last_four ? `•••• ${order.card_last_four}` : "";
  const cardType = order.card_type ? capitalizeBrand(order.card_type) : "";

  if (brand || last4) {
    const cardSummary = [brand || "Card", last4].filter(Boolean).join(" ");
    return cardType ? `${cardSummary} (${cardType})` : cardSummary;
  }

  const method = capitalizeBrand(order.payment_method_type || order.payment_method);
  if (method) return method;

  if (order.status === "pending" || order.status === "processing") {
    return "Awaiting payment method";
  }
  return "Dodo Payments";
}

export function mapCustomerSafeError(errorCode?: string | null, statusReason?: string | null): string {
  if (statusReason && !/fraud|risk|blocked by connector|internal/i.test(statusReason)) {
    return statusReason;
  }
  const code = (errorCode || "").toUpperCase();
  const safeMap: Record<string, string> = {
    INSUFFICIENT_FUNDS: "Your bank reported insufficient funds. Please try another payment method.",
    CARD_DECLINED: "Your card was declined by the issuing bank. Try another card or UPI.",
    DO_NOT_HONOR: "Your bank declined the transaction. Please contact your bank or try another method.",
    EXPIRED_CARD: "This card has expired. Please use a valid card or another payment method.",
    INCORRECT_CVC: "The security code (CVV/CVC) did not match. Please double-check and retry.",
    AUTHENTICATION_FAILED: "3D Secure or bank OTP verification was not completed.",
    AUTHENTICATION_REQUIRED: "Bank verification (3DS/OTP) was required but not completed.",
    PROCESSING_ERROR: "A temporary bank or network issue interrupted this payment. Please retry.",
    PAYMENT_CANCELLED: "Checkout was cancelled before payment completed.",
    SESSION_EXPIRED: "Checkout session expired after 30 minutes without payment completion.",
  };
  return (
    safeMap[code] ||
    "The payment could not be completed. No charge was captured — you can safely retry."
  );
}

export function getOrderStatusMeta(status: string): {
  label: string;
  badgeClass: string;
  amountLabel: string;
} {
  switch (status) {
    case "succeeded":
      return {
        label: "Paid",
        badgeClass: "bg-[#ecfdf3] text-[#15803d] border border-[#bbf7d0]",
        amountLabel: "Amount Paid",
      };
    case "processing":
      return {
        label: "Processing",
        badgeClass: "bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]",
        amountLabel: "Processing Amount",
      };
    case "pending":
      return {
        label: "Pending",
        badgeClass: "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]",
        amountLabel: "Amount Due",
      };
    case "refunded":
      return {
        label: "Refunded",
        badgeClass: "bg-[#f1f5f9] text-[#475569] border border-[#cbd5e1]",
        amountLabel: "Amount Refunded",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        badgeClass: "bg-[#f1f5f9] text-[#475569] border border-[#cbd5e1]",
        amountLabel: "Order Total",
      };
    case "expired":
      return {
        label: "Expired",
        badgeClass: "bg-[#f1f5f9] text-[#64748b] border border-[#e2e8f0]",
        amountLabel: "Order Total",
      };
    case "failed":
    default:
      return {
        label: "Failed",
        badgeClass: "bg-[#fef2f2] text-[#dc2626] border border-[#fecaca]",
        amountLabel: "Attempted Amount",
      };
  }
}

export interface PaymentDetailRow {
  label: string;
  value: string;
  mono?: boolean;
  href?: string;
}

export function buildPaymentDetailRows(
  order: PaymentOrderSummary,
  audience: "customer" | "admin"
): PaymentDetailRow[] {
  const rows: PaymentDetailRow[] = [];
  const isPaid = order.status === "succeeded" || order.status === "refunded";

  rows.push({ label: "Order Reference", value: order.order_ref, mono: true });
  rows.push({ label: "Payment Method", value: formatPaymentMethodLabel(order) });

  if (order.card_last_four) {
    const exp =
      order.card_exp_month && order.card_exp_year
        ? ` · Exp ${order.card_exp_month}/${order.card_exp_year}`
        : "";
    const holder =
      audience === "admin" && order.card_holder_name ? ` · ${order.card_holder_name}` : "";
    const country =
      audience === "admin" && order.card_issuing_country
        ? ` (${order.card_issuing_country})`
        : "";
    rows.push({
      label: "Card Details",
      value: `${capitalizeBrand(order.card_network) || "Card"} •••• ${order.card_last_four}${order.card_type ? ` (${capitalizeBrand(order.card_type)})` : ""}${exp}${holder}${country}`,
    });
  }

  if (order.upgrade_credit && Number(order.upgrade_credit) > 0) {
    rows.push({
      label: "Active Plan Credit",
      value: `−${formatCurrencyAmount(order.upgrade_credit, order.currency)}`,
    });
  }

  if (order.promo_code) {
    rows.push({
      label: "Promo Code",
      value: `${order.promo_code} (−${formatCurrencyAmount(order.promo_discount, order.currency)})`,
      mono: true,
    });
  }

  if (order.coins_used > 0) {
    const coinStatusText =
      order.coins_status === "refunded"
        ? " (Refunded to wallet)"
        : order.coins_status === "held"
          ? " (Held pending confirmation)"
          : "";
    rows.push({
      label: "Green Coins Used",
      value: `${order.coins_used} coins (−${formatCurrencyAmount(order.coins_discount, order.currency)})${coinStatusText}`,
    });
  }

  if (isPaid && order.dodo_payment_id) {
    rows.push({ label: "Payment ID", value: order.dodo_payment_id, mono: true });
  }

  if (isPaid && order.dodo_invoice_id) {
    rows.push({ label: "Invoice ID", value: order.dodo_invoice_id, mono: true });
  }

  if (isPaid) {
    rows.push({
      label: "Invoice / Receipt",
      value: "Download PDF Receipt",
      href: `/api/payments/${encodeURIComponent(order.order_ref)}/invoice`,
    });
  }

  if (order.status === "refunded" && (order.refund_id || order.refund_status)) {
    rows.push({
      label: "Refund",
      value: [order.refund_status, order.refund_id].filter(Boolean).join(" · "),
      mono: Boolean(order.refund_id),
    });
  }

  if (order.status === "failed" || order.status === "cancelled" || order.status === "expired") {
    rows.push({
      label: "Status Reason",
      value:
        audience === "admin"
          ? [order.error_code, order.error_message || order.status_reason]
              .filter(Boolean)
              .join(" — ") || "Payment did not complete"
          : mapCustomerSafeError(order.error_code, order.status_reason),
    });
  }

  if (audience === "admin") {
    rows.push({
      label: "Gateway & Mode",
      value: `${order.gateway === "promo_waiver" ? "Promo Waiver" : "Dodo Payments"} · ${order.gateway_env === "live_mode" ? "Live Mode" : "Test Mode"}`,
    });
    if (order.payment_provider) {
      rows.push({ label: "Provider", value: capitalizeBrand(order.payment_provider) });
    }
    if (order.dodo_session_id) {
      rows.push({ label: "Checkout Session", value: order.dodo_session_id, mono: true });
    }
    if (order.dodo_customer_id) {
      rows.push({ label: "Dodo Customer ID", value: order.dodo_customer_id, mono: true });
    }
    if (order.tax_amount != null && Number(order.tax_amount) > 0) {
      rows.push({
        label: "Tax Collected",
        value: formatCurrencyAmount(order.tax_amount, order.currency),
      });
    }
    if (order.settlement_amount != null && order.settlement_currency) {
      rows.push({
        label: "Settlement",
        value: formatCurrencyAmount(order.settlement_amount, order.settlement_currency),
      });
    }
    const billingParts = [
      order.billing_city,
      order.billing_state,
      order.billing_country,
      order.billing_zipcode,
    ].filter(Boolean);
    if (billingParts.length > 0) {
      rows.push({ label: "Billing Location", value: billingParts.join(", ") });
    }
  }

  return rows;
}
