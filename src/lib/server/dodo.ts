import crypto from "crypto";
import type { SiteSettings } from "../site-settings-types";

export type DodoEnv = "test_mode" | "live_mode";

export function getDodoBaseUrl(env: DodoEnv): string {
  return env === "live_mode" ? "https://live.dodopayments.com" : "https://test.dodopayments.com";
}

export function getDodoApiKey(env: DodoEnv): string {
  if (env === "live_mode") {
    return process.env.DODO_LIVE_API_KEY?.trim() || "";
  }
  return (
    process.env.DODO_TEST_API_KEY?.trim() ||
    process.env.DODO_PAYMENTS_API_KEY?.trim() ||
    process.env.DODO_API_KEY?.trim() ||
    ""
  );
}

export function getDodoWebhookSecret(env: DodoEnv): string {
  if (env === "live_mode") {
    return process.env.DODO_LIVE_WEBHOOK_SECRET?.trim() || "";
  }
  return (
    process.env.DODO_TEST_WEBHOOK_SECRET?.trim() ||
    process.env.DODO_PAYMENTS_WEBHOOK_KEY?.trim() ||
    process.env.DODO_WEBHOOK_SECRET?.trim() ||
    ""
  );
}

export function getDodoEnvDiagnostics() {
  return {
    testApiKeySet: Boolean(getDodoApiKey("test_mode")),
    testWebhookSecretSet: Boolean(getDodoWebhookSecret("test_mode")),
    liveApiKeySet: Boolean(getDodoApiKey("live_mode")),
    liveWebhookSecretSet: Boolean(getDodoWebhookSecret("live_mode")),
  };
}

export function resolveDodoProductId(
  dodo: SiteSettings["payments"]["dodo"],
  planTier: "pro" | "business",
  billingCycle: "monthly" | "yearly"
): string {
  const bucket = dodo.environment === "live_mode" ? dodo.liveProducts : dodo.testProducts;
  if (planTier === "pro") {
    if (billingCycle === "yearly") return (bucket?.proYearly || "").trim();
    return (bucket?.proMonthly || dodo.proProductId || "").trim();
  }
  if (billingCycle === "yearly") return (bucket?.businessYearly || "").trim();
  return (bucket?.businessMonthly || dodo.businessProductId || "").trim();
}

export interface DodoDiscountResult {
  discount_id: string;
  code: string;
}

export async function createDodoOneTimeDiscount(
  env: DodoEnv,
  params: {
    currency: "INR" | "USD";
    discountSubunits: number;
    productId: string;
    orderRef: string;
    expiresAtIso: string;
  }
): Promise<DodoDiscountResult> {
  const apiKey = getDodoApiKey(env);
  if (!apiKey) throw new Error("Dodo Payments API key is not configured.");

  const safeCode = `PP${crypto.randomBytes(5).toString("hex").toUpperCase()}`;
  const res = await fetch(`${getDodoBaseUrl(env)}/discounts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(10000),
    body: JSON.stringify({
      type: "flat",
      amount: params.discountSubunits,
      code: safeCode,
      name: `Prepress Order ${params.orderRef}`,
      currency_options: [
        {
          currency: params.currency,
          is_default: true,
          max_amount_possible: params.discountSubunits,
          minimum_subtotal: 0,
        },
      ],
      usage_limit: 1,
      per_customer_usage_limit: 1,
      expires_at: params.expiresAtIso,
      restricted_to: [params.productId],
      metadata: {
        order_ref: params.orderRef,
        source: "prepress_checkout",
      },
    }),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok || !data.code) {
    throw new Error(
      typeof data.message === "string"
        ? data.message
        : `Could not create checkout discount (${res.status}).`
    );
  }
  return {
    discount_id: String(data.discount_id || ""),
    code: String(data.code),
  };
}

export interface DodoCheckoutSessionResponse {
  session_id: string;
  checkout_url: string;
}

export async function createDodoCheckoutSession(
  env: DodoEnv,
  params: {
    productId: string;
    customAmountSubunits?: number | null;
    currency: "INR" | "USD";
    customerEmail: string;
    customerName: string;
    returnUrl: string;
    cancelUrl: string;
    discountCode?: string | null;
    metadata: Record<string, string>;
  }
): Promise<DodoCheckoutSessionResponse> {
  const apiKey = getDodoApiKey(env);
  if (!apiKey) throw new Error("Dodo Payments API key is not configured.");

  const cartItem: Record<string, unknown> = {
    product_id: params.productId,
    quantity: 1,
  };
  if (typeof params.customAmountSubunits === "number" && params.customAmountSubunits > 0) {
    cartItem.amount = params.customAmountSubunits;
  }

  const body: Record<string, unknown> = {
    product_cart: [cartItem],
    billing_currency: params.currency,
    customer: {
      email: params.customerEmail,
      name: params.customerName,
    },
    return_url: params.returnUrl,
    cancel_url: params.cancelUrl,
    session_expires_in_minutes: 30,
    feature_flags: {
      allow_discount_code: false,
    },
    metadata: params.metadata,
  };

  if (params.discountCode) {
    body.discount_codes = [params.discountCode];
  }

  const res = await fetch(`${getDodoBaseUrl(env)}/checkouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(12000),
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const checkoutUrl = String(data.checkout_url || data.payment_link || "");
  const sessionId = String(data.session_id || data.id || "");

  if (!res.ok || !checkoutUrl) {
    throw new Error(
      typeof data.message === "string"
        ? data.message
        : `Dodo Payments checkout error (${res.status}).`
    );
  }

  return { session_id: sessionId, checkout_url: checkoutUrl };
}

export interface DodoSessionStatus {
  id: string;
  payment_id: string | null;
  payment_status: string | null;
  customer_email: string | null;
  customer_name: string | null;
  created_at: string | null;
}

export async function getDodoCheckoutSession(
  env: DodoEnv,
  sessionId: string
): Promise<DodoSessionStatus | null> {
  const apiKey = getDodoApiKey(env);
  if (!apiKey || !sessionId) return null;

  const res = await fetch(
    `${getDodoBaseUrl(env)}/checkouts/${encodeURIComponent(sessionId)}`,
    {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    }
  );
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!data) return null;

  return {
    id: String(data.id || sessionId),
    payment_id: typeof data.payment_id === "string" ? data.payment_id : null,
    payment_status: typeof data.payment_status === "string" ? data.payment_status : null,
    customer_email: typeof data.customer_email === "string" ? data.customer_email : null,
    customer_name: typeof data.customer_name === "string" ? data.customer_name : null,
    created_at: typeof data.created_at === "string" ? data.created_at : null,
  };
}

export interface DodoPaymentObject {
  payment_id: string;
  checkout_session_id?: string | null;
  status?: string | null;
  total_amount?: number | null;
  tax?: number | null;
  currency?: string | null;
  settlement_amount?: number | null;
  settlement_currency?: string | null;
  payment_method?: string | null;
  payment_method_type?: string | null;
  payment_provider?: string | null;
  card_network?: string | null;
  card_last_four?: string | null;
  card_type?: string | null;
  card_exp_month?: string | null;
  card_exp_year?: string | null;
  card_holder_name?: string | null;
  card_issuing_country?: string | null;
  invoice_id?: string | null;
  invoice_url?: string | null;
  error_code?: string | null;
  error_message?: string | null;
  customer?: {
    customer_id?: string | null;
    email?: string | null;
    name?: string | null;
  } | null;
  billing?: {
    city?: string | null;
    state?: string | null;
    country?: string | null;
    zipcode?: string | null;
  } | null;
  metadata?: Record<string, string> | null;
  refunds?: Array<{
    refund_id?: string | null;
    status?: string | null;
    amount?: number | null;
  }> | null;
  created_at?: string | null;
}

export async function getDodoPayment(
  env: DodoEnv,
  paymentId: string
): Promise<DodoPaymentObject | null> {
  const apiKey = getDodoApiKey(env);
  if (!apiKey || !paymentId) return null;

  const res = await fetch(
    `${getDodoBaseUrl(env)}/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    }
  );
  if (!res.ok) return null;
  return (await res.json().catch(() => null)) as DodoPaymentObject | null;
}

export async function fetchDodoPaymentInvoicePdf(
  env: DodoEnv,
  paymentId: string
): Promise<{ ok: boolean; buffer?: ArrayBuffer; contentType?: string; status: number }> {
  const apiKey = getDodoApiKey(env);
  if (!apiKey || !paymentId) return { ok: false, status: 503 };

  const res = await fetch(
    `${getDodoBaseUrl(env)}/invoices/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    }
  );
  if (!res.ok) return { ok: false, status: res.status };
  const buffer = await res.arrayBuffer();
  return {
    ok: true,
    buffer,
    contentType: res.headers.get("content-type") || "application/pdf",
    status: res.status,
  };
}

export interface DodoProductItem {
  product_id: string;
  name: string;
  price?: number | null;
  currency?: string | null;
  is_recurring?: boolean;
  pay_what_you_want?: boolean;
}

export async function listDodoProducts(env: DodoEnv): Promise<{
  ok: boolean;
  products: DodoProductItem[];
  error?: string;
}> {
  const apiKey = getDodoApiKey(env);
  if (!apiKey) {
    return {
      ok: false,
      products: [],
      error: `Missing ${env === "live_mode" ? "DODO_LIVE_API_KEY" : "DODO_TEST_API_KEY"} in server environment.`,
    };
  }
  try {
    const res = await fetch(`${getDodoBaseUrl(env)}/products?page_size=50`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as {
      items?: Array<Record<string, unknown>>;
      message?: string;
    };
    if (!res.ok) {
      return {
        ok: false,
        products: [],
        error: data.message || `Dodo API responded with HTTP ${res.status}.`,
      };
    }
    const items = Array.isArray(data.items) ? data.items : [];
    const products: DodoProductItem[] = items.map((p) => {
      const priceObj = (p.price_detail || p.price || {}) as Record<string, unknown>;
      return {
        product_id: String(p.product_id || ""),
        name: String(p.name || "Untitled Product"),
        price:
          typeof priceObj.price === "number"
            ? priceObj.price
            : typeof p.price === "number"
              ? p.price
              : null,
        currency:
          typeof priceObj.currency === "string"
            ? priceObj.currency
            : typeof p.currency === "string"
              ? p.currency
              : null,
        is_recurring: Boolean(p.is_recurring),
        pay_what_you_want: Boolean(priceObj.pay_what_you_want),
      };
    });
    return { ok: true, products };
  } catch (err) {
    return {
      ok: false,
      products: [],
      error: err instanceof Error ? err.message : "Could not reach Dodo Payments API.",
    };
  }
}

export function verifyDodoWebhookSignature(
  rawBody: string,
  headers: {
    webhookId: string | null;
    webhookTimestamp: string | null;
    webhookSignature: string | null;
  },
  secret: string
): boolean {
  if (!secret || !headers.webhookId || !headers.webhookTimestamp || !headers.webhookSignature) {
    return false;
  }

  const tsRaw = headers.webhookTimestamp.trim();
  if (!/^\d+$/.test(tsRaw)) return false;
  const tsNum = Number(tsRaw);
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - tsNum) > 300) {
    return false;
  }

  const cleanSecret = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const keyBytes = Buffer.from(cleanSecret, "base64");
  if (keyBytes.length === 0) return false;

  const signedContent = `${headers.webhookId}.${tsRaw}.${rawBody}`;
  const expectedSig = crypto
    .createHmac("sha256", keyBytes)
    .update(signedContent, "utf8")
    .digest("base64");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  const candidates = headers.webhookSignature.trim().split(/\s+/);
  for (const entry of candidates) {
    const commaIdx = entry.indexOf(",");
    if (commaIdx <= 0) continue;
    const version = entry.slice(0, commaIdx);
    const sig = entry.slice(commaIdx + 1);
    if (version !== "v1" || !sig) continue;
    const actualBuf = Buffer.from(sig, "utf8");
    if (
      actualBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(actualBuf, expectedBuf)
    ) {
      return true;
    }
  }
  return false;
}
