import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { getSiteSettings } from "@/lib/server/site-settings";
import {
  createUserSession,
  getCurrentUser,
  getViewerTimeZoneFromCookies,
  signPendingUser2fa,
  USER_SESSION_COOKIE,
} from "@/lib/server/auth";
import {
  lookupGeoIp,
  parseDeviceLabel,
  recordActivityEvent,
} from "@/lib/server/ip-intel";
import {
  buildLoginAlertEmailHtml,
  formatUserLocalTime,
  sendTransactionalEmail,
} from "@/lib/server/email";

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
  const appUrl = resolveOAuthOrigin(req);
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state") || "";
  const storedState = req.cookies.get("pp_google_state")?.value || "";
  const mode = state.startsWith("link:") ? "link" : "login";
  const failTarget = mode === "link" ? "/profile" : "/auth";

  if (!code || !state || state !== storedState) {
    return NextResponse.redirect(new URL(`${failTarget}?error=google_state_invalid`, appUrl));
  }

  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret || !isDatabaseConfigured()) {
    return NextResponse.redirect(new URL(`${failTarget}?error=google_not_configured`, appUrl));
  }

  try {
    const redirectUri = `${appUrl}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL(`${failTarget}?error=google_token_failed`, appUrl));
    }
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) {
      return NextResponse.redirect(new URL(`${failTarget}?error=google_token_failed`, appUrl));
    }

    const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!infoRes.ok) {
      return NextResponse.redirect(new URL(`${failTarget}?error=google_profile_failed`, appUrl));
    }

    const profile = (await infoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    const googleSub = profile.sub || "";
    const googleEmail = (profile.email || "").trim().toLowerCase();
    const googleName = (profile.name || googleEmail.split("@")[0] || "PREPRESS USER")
      .trim()
      .replace(/\s+/g, " ")
      .slice(0, 80)
      .toUpperCase();

    if (!googleSub || !googleEmail || profile.email_verified !== true) {
      return NextResponse.redirect(new URL(`${failTarget}?error=google_unverified_email`, appUrl));
    }

    await ensureSchema();
    const pool = getPool();
    const tz = await getViewerTimeZoneFromCookies();
    const currentUser = await getCurrentUser();

    if (mode === "link" && currentUser) {
      const existingOwner = await pool.query(
        `SELECT user_id FROM user_identities WHERE provider = 'google' AND provider_user_id = $1`,
        [googleSub]
      );
      if (existingOwner.rows.length > 0 && existingOwner.rows[0].user_id !== currentUser.id) {
        return NextResponse.redirect(new URL(`/profile?error=google_already_linked`, appUrl));
      }
      await pool.query(
        `INSERT INTO user_identities (user_id, provider, provider_user_id, provider_email)
         VALUES ($1, 'google', $2, $3)
         ON CONFLICT (user_id, provider)
         DO UPDATE SET provider_user_id = EXCLUDED.provider_user_id, provider_email = EXCLUDED.provider_email, linked_at = now()`,
        [currentUser.id, googleSub, googleEmail]
      );
      void recordActivityEvent({
        req,
        userId: currentUser.id,
        email: currentUser.email,
        eventType: "google_link",
        path: "/profile",
      });
      const res = NextResponse.redirect(new URL(`/profile?linked=google`, appUrl));
      res.cookies.delete("pp_google_state");
      return res;
    }

    let userId: string | null = null;
    let userName = googleName;
    let userEmail = googleEmail;
    let requiresTotp = false;

    const byGoogle = await pool.query(
      `SELECT u.id, u.email, u.name, u.banned, u.totp_enabled
       FROM user_identities ui
       JOIN users u ON u.id = ui.user_id
       WHERE ui.provider = 'google' AND ui.provider_user_id = $1
       LIMIT 1`,
      [googleSub]
    );

    if (byGoogle.rows.length > 0) {
      if (byGoogle.rows[0].banned) {
        return NextResponse.redirect(new URL(`/auth?error=account_blocked`, appUrl));
      }
      userId = byGoogle.rows[0].id;
      userEmail = byGoogle.rows[0].email;
      userName = byGoogle.rows[0].name;
      requiresTotp = Boolean(byGoogle.rows[0].totp_enabled);
    } else {
      const byEmail = await pool.query(
        `SELECT id, email, name, banned, totp_enabled, password_hash FROM users WHERE lower(email) = lower($1) LIMIT 1`,
        [googleEmail]
      );
      if (byEmail.rows.length > 0) {
        if (byEmail.rows[0].banned) {
          return NextResponse.redirect(new URL(`/auth?error=account_blocked`, appUrl));
        }
        if (byEmail.rows[0].totp_enabled) {
          const res = NextResponse.redirect(new URL(`/auth?error=google_2fa_link_required`, appUrl));
          res.cookies.delete("pp_google_state");
          return res;
        }
        userId = byEmail.rows[0].id;
        userEmail = byEmail.rows[0].email;
        userName = byEmail.rows[0].name;
        await pool.query(`UPDATE users SET email_verified = true, updated_at = now() WHERE id = $1`, [
          userId,
        ]);
      } else {
        const siteSettings = await getSiteSettings();
        if (!siteSettings.site.allowNewSignups) {
          return NextResponse.redirect(new URL(`/auth?error=signups_paused`, appUrl));
        }
        const created = await pool.query(
          `INSERT INTO users (email, name, email_verified, plan_tier, green_coins, timezone)
           VALUES ($1, $2, true, 'free', 0, $3)
           RETURNING id, email, name`,
          [googleEmail, googleName, tz]
        );
        userId = created.rows[0].id;
        userEmail = created.rows[0].email;
        userName = created.rows[0].name;
      }

      await pool.query(
        `INSERT INTO user_identities (user_id, provider, provider_user_id, provider_email)
         VALUES ($1, 'google', $2, $3)
         ON CONFLICT (user_id, provider)
         DO UPDATE SET provider_user_id = EXCLUDED.provider_user_id, provider_email = EXCLUDED.provider_email`,
        [userId, googleSub, googleEmail]
      );
    }

    if (requiresTotp && userId) {
      const pendingToken = signPendingUser2fa(userId);
      const res = NextResponse.redirect(new URL(`/auth?step=2fa`, appUrl));
      res.cookies.delete("pp_google_state");
      res.cookies.set("pp_user_2fa", pendingToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 300,
      });
      return res;
    }

    const ua = req.headers.get("user-agent") || "";
    const dev = parseDeviceLabel(ua);
    const geo = await lookupGeoIp(req);
    const ipStr = geo.ipv4 || geo.ipv6 || "Unavailable";
    const location =
      [geo.city, geo.region, geo.country].filter(Boolean).join(", ") || "Unknown location";

    const rawSession = await createUserSession({
      userId: userId!,
      ip: geo.ipv4 || geo.ipv6,
      userAgent: ua,
      deviceLabel: dev.label,
      timezone: tz,
    });

    void recordActivityEvent({
      req,
      userId: userId!,
      email: userEmail,
      eventType: "login",
      path: "/auth",
    });

    void sendTransactionalEmail({
      to: userEmail,
      subject: "Signed in to Prepress via Google",
      html: buildLoginAlertEmailHtml({
        name: userName,
        method: "Google Sign-In",
        meta: {
          device: dev.label,
          ip: ipStr,
          location,
          localTime: formatUserLocalTime(tz !== "UTC" ? tz : geo.timezoneId || "UTC"),
        },
      }),
    });

    const rawNextCookie = (req.cookies.get("pp_auth_next")?.value || "").trim();
    const safeNextDest =
      rawNextCookie.startsWith("/") &&
      !rawNextCookie.startsWith("//") &&
      !rawNextCookie.startsWith("/api/")
        ? rawNextCookie
        : "/studio";

    const res = NextResponse.redirect(new URL(safeNextDest, appUrl));
    res.cookies.delete("pp_google_state");
    res.cookies.delete("pp_auth_next");
    res.cookies.set(USER_SESSION_COOKIE, rawSession, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
    return res;
  } catch {
    return NextResponse.redirect(new URL(`${failTarget}?error=google_callback_error`, appUrl));
  }
}
