import { NextRequest, NextResponse } from "next/server";
import { generateOpaqueToken } from "@/lib/server/auth";

function resolveOAuthOrigin(req: NextRequest): string {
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

export async function GET(req: NextRequest) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const appUrl = resolveOAuthOrigin(req);
  const mode = req.nextUrl.searchParams.get("mode") === "link" ? "link" : "login";
  const rawNext = (req.nextUrl.searchParams.get("next") || "").trim();
  const safeNext =
    rawNext.startsWith("/") && !rawNext.startsWith("//") && !rawNext.startsWith("/api/")
      ? rawNext
      : "";

  if (!clientId) {
    const target = mode === "link" ? "/profile?error=google_not_configured" : "/auth?error=google_not_configured";
    return NextResponse.redirect(new URL(target, appUrl));
  }

  const state = generateOpaqueToken(24);
  const redirectUri = `${appUrl}/api/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "online",
    prompt: "select_account",
    state: `${mode}:${state}`,
  });

  const res = NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
  res.cookies.set("pp_google_state", `${mode}:${state}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 600,
  });
  if (safeNext && mode === "login") {
    res.cookies.set("pp_auth_next", safeNext, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 600,
    });
  } else {
    res.cookies.delete("pp_auth_next");
  }
  return res;
}
