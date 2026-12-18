import { NextRequest, NextResponse } from "next/server";

/**
 * Dodo Payments Checkout Route Handler (Phase 1 ready).
 * Reads DODO_PAYMENTS_API_KEY and DODO_PAYMENTS_ENVIRONMENT from .env.
 * When live/test keys are added in .env, this endpoint creates a real Dodo Payments checkout session.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { plan?: "student" | "printshop" };
    const plan = body.plan ?? "student";

    const apiKey = process.env.DODO_PAYMENTS_API_KEY;
    const environment = process.env.DODO_PAYMENTS_ENVIRONMENT || "test_mode";
    const returnUrl =
      process.env.DODO_PAYMENTS_RETURN_URL || "http://localhost:3000/?checkout=success";

    const productId =
      plan === "printshop"
        ? process.env.NEXT_PUBLIC_DODO_SHOP_PRODUCT_ID || "pdt_printshop_monthly"
        : process.env.NEXT_PUBLIC_DODO_STUDENT_PRODUCT_ID || "pdt_student_monthly";

    if (!apiKey) {
      return NextResponse.json({
        mode: "preview",
        message:
          "Dodo Payments test preview active. Add DODO_PAYMENTS_API_KEY in .env to launch live Dodo hosted checkout.",
        plan,
        productId,
        environment,
        returnUrl,
      });
    }

    const baseUrl =
      environment === "live_mode"
        ? "https://live.dodopayments.com"
        : "https://test.dodopayments.com";

    const dodoRes = await fetch(`${baseUrl}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        return_url: returnUrl,
      }),
    });

    if (!dodoRes.ok) {
      const errText = await dodoRes.text();
      return NextResponse.json(
        { error: "Dodo Payments checkout creation failed", detail: errText },
        { status: 502 }
      );
    }

    const data = await dodoRes.json();
    return NextResponse.json({
      mode: "live",
      checkoutUrl: data.checkout_url,
      sessionId: data.session_id,
    });
  } catch {
    return NextResponse.json({ error: "Invalid checkout request" }, { status: 400 });
  }
}
