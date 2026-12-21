import { NextRequest, NextResponse } from "next/server";
import { getSiteSettings } from "@/lib/server/site-settings";
import { getCurrentUser } from "@/lib/server/auth";

export async function POST(req: NextRequest) {
  const siteSettings = await getSiteSettings();
  if (!siteSettings.payments.dodo.enabled) {
    return NextResponse.json(
      {
        mode: "disabled",
        error: siteSettings.payments.disabledMessage,
      },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    plan?: "pro" | "business" | "student" | "printshop";
    billing?: "monthly" | "yearly";
  };
  const plan = body.plan === "business" || body.plan === "printshop" ? "business" : "pro";

  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
  const productId =
    plan === "business"
      ? siteSettings.payments.dodo.businessProductId ||
        process.env.NEXT_PUBLIC_DODO_BUSINESS_PRODUCT_ID ||
        ""
      : siteSettings.payments.dodo.proProductId ||
        process.env.NEXT_PUBLIC_DODO_PRO_PRODUCT_ID ||
        "";

  if (!apiKey || !productId) {
    return NextResponse.json(
      {
        mode: "unconfigured",
        error:
          "Dodo Payments checkout is enabled, but the gateway credentials or plan Product IDs are not configured yet.",
      },
      { status: 503 }
    );
  }

  const user = await getCurrentUser();
  const envBase =
    siteSettings.payments.dodo.environment === "live_mode"
      ? "https://live.dodopayments.com"
      : "https://test.dodopayments.com";
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin).replace(/\/$/, "");

  try {
    const dodoRes = await fetch(`${envBase}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        return_url: `${appUrl}/pricing?checkout=success`,
        ...(user ? { customer: { email: user.email, name: user.name } } : {}),
        metadata: {
          plan,
          billing: body.billing || "monthly",
          userId: user?.id || "",
        },
      }),
    });

    const data = (await dodoRes.json().catch(() => ({}))) as {
      checkout_url?: string;
      message?: string;
    };

    if (!dodoRes.ok || !data.checkout_url) {
      return NextResponse.json(
        { error: data.message || "Could not create Dodo Payments checkout session." },
        { status: 502 }
      );
    }

    return NextResponse.json({ mode: "live", checkoutUrl: data.checkout_url });
  } catch {
    return NextResponse.json(
      { error: "Unable to connect to Dodo Payments right now." },
      { status: 502 }
    );
  }
}
