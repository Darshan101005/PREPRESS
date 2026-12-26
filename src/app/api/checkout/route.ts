import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";
import { getSiteSettings } from "@/lib/server/site-settings";
import { lookupGeoIp, recordActivityEvent } from "@/lib/server/ip-intel";
import { computeCheckoutQuote } from "@/lib/server/promo";
import { getUserActivePlanState } from "@/lib/server/plan-upgrade";
import { evaluatePlanTransition } from "@/lib/plan-upgrade";
import {
  createDodoCheckoutSession,
  createDodoOneTimeDiscount,
  DodoEnv,
  getDodoApiKey,
  resolveDodoProductId,
} from "@/lib/server/dodo";
import {
  generateOrderRef,
  getActivePendingOrderForUser,
  reconcileOrderState,
} from "@/lib/server/payments";

function resolveOrigin(req: NextRequest): string {
  const origin = req.nextUrl.origin.replace(/\/$/, "");
  const host = req.nextUrl.hostname.toLowerCase();
  if (
    host === "tryprepress.xyz" ||
    host === "tryprepress.vercel.app" ||
    host === "localhost" ||
    host === "127.0.0.1"
  ) {
    return origin;
  }
  return (process.env.NEXT_PUBLIC_APP_URL || origin).replace(/\/$/, "");
}

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database connection is not configured." }, { status: 503 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Please sign in to your Prepress account before upgrading.", requiresAuth: true },
      { status: 401 }
    );
  }

  const settings = await getSiteSettings();
  const dodo = settings.payments.dodo;
  if (!dodo.enabled) {
    return NextResponse.json(
      {
        error:
          settings.payments.disabledMessage ||
          "Online upgrades are currently disabled by the administrator.",
      },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    plan?: "pro" | "business";
    billing?: "monthly" | "yearly";
    promoCode?: string;
    useGreenCoins?: boolean;
    requestedCoins?: number;
  };

  const planTier = body.plan === "business" ? "business" : "pro";
  const billingCycle = body.billing === "yearly" ? "yearly" : "monthly";
  const geo = await lookupGeoIp(req);
  const currency: "INR" | "USD" = geo.countryCode === "IN" ? "INR" : "USD";

  const env: DodoEnv = dodo.environment === "live_mode" ? "live_mode" : "test_mode";
  const productId = resolveDodoProductId(dodo, planTier, billingCycle);

  await ensureSchema();
  const existingPending = await getActivePendingOrderForUser(user.id, true).catch(() => null);
  if (existingPending) {
    return NextResponse.json(
      {
        error: `You already have a payment in progress (${existingPending.orderRef}). To prevent double charges, wait until it completes, is cancelled, or expires before trying again.`,
        pendingOrder: existingPending,
      },
      { status: 409 }
    );
  }

  const pool = getPool();
  const client = await pool.connect();

  let orderRef = "";
  let heldCoins = 0;
  let quoteFinalAmount = 0;
  let quoteTotalDiscount = 0;
  let quotePromoCode: string | null = null;
  let expiresAtIso = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  try {
    await client.query("BEGIN");

    const userLock = await client.query(
      `SELECT id, email, name, green_coins, banned, plan_tier, billing_cycle, plan_expires_at, active_order_ref
       FROM users WHERE id = $1 FOR UPDATE`,
      [user.id]
    );
    if (userLock.rows.length === 0 || userLock.rows[0].banned) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Account is not eligible for checkout." }, { status: 403 });
    }

    const activeRow = userLock.rows[0];
    const pendingCheck = await client.query(
      `SELECT order_ref, plan_tier, billing_cycle, final_amount, currency, status, expires_at, checkout_url, dodo_payment_id
       FROM payment_orders
       WHERE user_id = $1 AND status IN ('pending', 'processing')
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [user.id]
    );
    if (pendingCheck.rows.length > 0) {
      const pRow = pendingCheck.rows[0];
      await client.query("ROLLBACK");
      return NextResponse.json(
        {
          error: `You already have a payment in progress (${pRow.order_ref}). To prevent double charges, wait until it completes, is cancelled, or expires before trying again.`,
          pendingOrder: {
            orderRef: String(pRow.order_ref),
            planTier: pRow.plan_tier === "business" ? "business" : "pro",
            billingCycle: pRow.billing_cycle === "yearly" ? "yearly" : "monthly",
            finalAmount: Number(pRow.final_amount || 0),
            currency: pRow.currency === "USD" ? "USD" : "INR",
            status: pRow.status === "processing" ? "processing" : "pending",
            expiresAt:
              pRow.expires_at instanceof Date
                ? pRow.expires_at.toISOString()
                : pRow.expires_at
                  ? String(pRow.expires_at)
                  : null,
            checkoutUrl:
              pRow.status === "pending" && !pRow.dodo_payment_id && pRow.checkout_url
                ? String(pRow.checkout_url)
                : null,
          },
        },
        { status: 409 }
      );
    }

    const activePlanState = await getUserActivePlanState(user.id, client);
    const transition = evaluatePlanTransition({
      current: activePlanState,
      targetPlan: planTier,
      targetBilling: billingCycle,
      currency,
      pricing: settings.pricing,
    });
    if (!transition.allowed) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        {
          error: transition.reason || "This plan transition is not allowed while your current plan is active.",
          action: transition.action,
        },
        { status: 409 }
      );
    }

    const freshCoins = Number(activeRow.green_coins || 0);
    const quote = await computeCheckoutQuote({
      userId: user.id,
      userGreenCoins: freshCoins,
      planTier,
      billingCycle,
      currency,
      upgradeCredit: transition.upgradeCredit,
      upgradeCreditLabel: transition.creditLabel,
      promoCode: body.promoCode || "",
      useGreenCoins: Boolean(body.useGreenCoins),
      requestedCoins:
        body.requestedCoins !== undefined && body.requestedCoins !== null
          ? Number(body.requestedCoins)
          : null,
      siteSettings: settings,
      dbClient: client,
      lockPromoRow: true,
    });

    if (!quote.ok) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: quote.error || "Invalid checkout configuration." },
        { status: 400 }
      );
    }

    if (quote.finalAmount > 0) {
      const apiKey = getDodoApiKey(env);
      if (!apiKey || !productId) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          {
            error:
              "Payment gateway credentials or product mapping for this billing cycle are incomplete. Please contact support.",
          },
          { status: 503 }
        );
      }
    }

    orderRef = generateOrderRef();
    heldCoins = quote.coinsApplied;
    quoteFinalAmount = quote.finalAmount;
    quoteTotalDiscount = quote.totalDiscount;
    quotePromoCode = quote.promoCode;
    expiresAtIso = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    if (heldCoins > 0) {
      const upd = await client.query(
        `UPDATE users SET green_coins = green_coins - $2, updated_at = now()
         WHERE id = $1 AND green_coins >= $2
         RETURNING green_coins`,
        [user.id, heldCoins]
      );
      if (upd.rows.length === 0) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { error: "Insufficient Green Coins balance. Please refresh and try again." },
          { status: 409 }
        );
      }
      const balAfter = Number(upd.rows[0].green_coins || 0);
      await client.query(
        `INSERT INTO coin_ledger (user_id, delta, balance_after, reason, tool_slug, description)
         VALUES ($1, $2, $3, 'checkout_hold', 'billing', $4)`,
        [
          user.id,
          -heldCoins,
          balAfter,
          `Applied ${heldCoins} Green Coins toward ${planTier} (${billingCycle}) order ${orderRef}`,
        ]
      );
    }

    const isZeroPay = quoteFinalAmount <= 0;

    await client.query(
      `INSERT INTO payment_orders (
        order_ref, user_id, user_email, customer_name, plan_tier, billing_cycle, currency,
        base_amount, upgrade_credit, promo_code, promo_discount, coins_used, coins_discount, coins_status,
        final_amount, status, gateway, gateway_env, payment_method, expires_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,
        $8,$9,$10,$11,$12,$13,$14,
        $15,'pending',$16,$17,$18,$19
      )`,
      [
        orderRef,
        user.id,
        user.email,
        user.name,
        planTier,
        billingCycle,
        currency,
        quote.baseAmount,
        quote.upgradeCredit,
        quotePromoCode,
        quote.promoDiscount,
        heldCoins,
        quote.coinsDiscount,
        heldCoins > 0 ? "held" : "none",
        quoteFinalAmount,
        isZeroPay ? "promo_waiver" : "dodo",
        env,
        isZeroPay ? "promo_waiver" : null,
        expiresAtIso,
      ]
    );

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    const pgCode = (err as { code?: string } | null)?.code;
    if (pgCode === "23505") {
      return NextResponse.json(
        {
          error:
            "A payment is already in progress for your account. Please wait for it to finish, cancel, or expire before starting another checkout.",
        },
        { status: 409 }
      );
    }
    console.error("Checkout init error:", err);
    return NextResponse.json(
      { error: "Could not initialize checkout order. Please try again." },
      { status: 500 }
    );
  } finally {
    client.release();
  }

  if (quoteFinalAmount <= 0) {
    const fulfilled = await reconcileOrderState({
      orderRef,
      targetStatus: "succeeded",
      statusReason: "100% covered by promo code / Green Coins",
      req,
    });
    void recordActivityEvent({
      req,
      userId: user.id,
      email: user.email,
      eventType: "payment_succeeded",
      toolSlug: `${planTier}_${billingCycle}`,
      path: "/pricing",
    });
    return NextResponse.json({
      ok: true,
      instantActivated: true,
      orderRef,
      status: fulfilled.order?.status || "succeeded",
    });
  }

  try {
    const appOrigin = resolveOrigin(req);
    const returnUrl = `${appOrigin}/pricing?checkout=return&order=${encodeURIComponent(orderRef)}`;
    const cancelUrl = `${appOrigin}/pricing?checkout=cancelled&order=${encodeURIComponent(orderRef)}`;

    let dodoDiscountCode: string | null = null;
    if (quoteTotalDiscount > 0) {
      const discountSubunits = Math.round(quoteTotalDiscount * 100);
      if (discountSubunits > 0) {
        const disc = await createDodoOneTimeDiscount(env, {
          currency,
          discountSubunits,
          productId,
          orderRef,
          expiresAtIso,
        });
        dodoDiscountCode = disc.code;
      }
    }

    const session = await createDodoCheckoutSession(env, {
      productId,
      currency,
      customerEmail: user.email,
      customerName: user.name,
      returnUrl,
      cancelUrl,
      discountCode: dodoDiscountCode,
      metadata: {
        order_ref: orderRef,
        user_id: user.id,
        plan_tier: planTier,
        billing_cycle: billingCycle,
        currency,
        coins_used: String(heldCoins),
        promo_code: quotePromoCode || "",
      },
    });

    await pool.query(
      `UPDATE payment_orders
       SET dodo_session_id = $2,
           dodo_discount_code = $3,
           checkout_url = $4,
           updated_at = now()
       WHERE order_ref = $1`,
      [orderRef, session.session_id, dodoDiscountCode, session.checkout_url]
    );

    void recordActivityEvent({
      req,
      userId: user.id,
      email: user.email,
      eventType: "checkout_started",
      toolSlug: `${planTier}_${billingCycle}`,
      path: "/pricing",
    });

    return NextResponse.json({
      ok: true,
      orderRef,
      sessionId: session.session_id,
      checkoutUrl: session.checkout_url,
      environment: env,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Could not start Dodo checkout session.";
    await reconcileOrderState({
      orderRef,
      expectedGatewayEnv: env,
      targetStatus: "failed",
      statusReason: reason,
    }).catch(() => {});
    return NextResponse.json({ error: reason }, { status: 502 });
  }
}
