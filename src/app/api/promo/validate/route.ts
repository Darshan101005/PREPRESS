import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/server/auth";
import { getSiteSettings } from "@/lib/server/site-settings";
import { lookupGeoIp } from "@/lib/server/ip-intel";
import { computeCheckoutQuote } from "@/lib/server/promo";
import { getActivePendingOrderForUser } from "@/lib/server/payments";
import { getUserActivePlanState } from "@/lib/server/plan-upgrade";
import { evaluatePlanTransition } from "@/lib/plan-upgrade";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    plan?: "pro" | "business";
    billing?: "monthly" | "yearly";
    promoCode?: string;
    useGreenCoins?: boolean;
    requestedCoins?: number;
  };

  const planTier = body.plan === "business" ? "business" : "pro";
  const billingCycle = body.billing === "yearly" ? "yearly" : "monthly";

  const [user, siteSettings, geo] = await Promise.all([
    getCurrentUser(),
    getSiteSettings(),
    lookupGeoIp(req),
  ]);

  if (user) {
    const pendingOrder = await getActivePendingOrderForUser(user.id, true).catch(() => null);
    if (pendingOrder) {
      return NextResponse.json(
        {
          ok: false,
          blocked: true,
          pendingOrder,
          error: `You already have a payment in progress (${pendingOrder.orderRef}). To prevent double charges, wait until it completes, is cancelled, or expires before starting a new checkout.`,
        },
        { status: 409 }
      );
    }
  }

  const freshUser = user ? await getCurrentUser() : null;
  const currency: "INR" | "USD" = geo.countryCode === "IN" ? "INR" : "USD";

  let upgradeCredit = 0;
  let upgradeCreditLabel: string | null = null;

  if (freshUser) {
    const activeState = await getUserActivePlanState(freshUser.id);
    const transition = evaluatePlanTransition({
      current: activeState,
      targetPlan: planTier,
      targetBilling: billingCycle,
      currency,
      pricing: siteSettings.pricing,
    });
    if (!transition.allowed) {
      return NextResponse.json(
        {
          ok: false,
          blocked: true,
          action: transition.action,
          error: transition.reason || "This plan change is not available right now.",
        },
        { status: 409 }
      );
    }
    upgradeCredit = transition.upgradeCredit;
    upgradeCreditLabel = transition.creditLabel;
  }

  const quote = await computeCheckoutQuote({
    userId: freshUser?.id || null,
    userGreenCoins: freshUser?.greenCoins || 0,
    planTier,
    billingCycle,
    currency,
    upgradeCredit,
    upgradeCreditLabel,
    promoCode: body.promoCode || "",
    useGreenCoins: Boolean(body.useGreenCoins),
    requestedCoins:
      body.requestedCoins !== undefined && body.requestedCoins !== null
        ? Number(body.requestedCoins)
        : null,
    siteSettings,
  });

  if (!quote.ok) {
    return NextResponse.json({ ...quote }, { status: 400 });
  }

  return NextResponse.json(quote);
}
