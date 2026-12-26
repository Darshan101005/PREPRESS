import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import {
  createUserSession,
  getCurrentUser,
  hashToken,
  USER_SESSION_COOKIE,
  verifyPendingUser2fa,
} from "@/lib/server/auth";
import { generateTotpSecret, otpauthURL, verifyTotp } from "@/lib/server/totp";
import { lookupGeoIp, parseDeviceLabel, recordActivityEvent } from "@/lib/server/ip-intel";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  return NextResponse.json({ enabled: user.totpEnabled });
}

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not connected." }, { status: 503 });
  }
  await ensureSchema();
  const pool = getPool();

  const body = (await req.json().catch(() => ({}))) as {
    action?: "setup" | "enable" | "disable" | "verify-login";
    code?: string;
    timezone?: string;
    deviceHash?: string;
  };

  if (body.action === "verify-login") {
    const pendingCookie = req.cookies.get("pp_user_2fa")?.value;
    const pending = pendingCookie ? verifyPendingUser2fa(pendingCookie) : null;
    if (!pending) {
      return NextResponse.json({ error: "2FA session expired. Sign in again." }, { status: 401 });
    }
    const row = await pool.query(
      `SELECT id, email, name, totp_secret, timezone FROM users WHERE id = $1`,
      [pending.userId]
    );
    const user = row.rows[0];
    if (!user || !verifyTotp(user.totp_secret, body.code || "")) {
      return NextResponse.json({ error: "Invalid 6-digit authenticator code." }, { status: 400 });
    }
    const ua = req.headers.get("user-agent") || "";
    const dev = parseDeviceLabel(ua);
    const geo = await lookupGeoIp(req);
    const rawSession = await createUserSession({
      userId: user.id,
      ip: geo.ipv4 || geo.ipv6,
      userAgent: ua,
      deviceLabel: dev.label,
      timezone: body.timezone || user.timezone || "UTC",
    });

    void recordActivityEvent({
      req,
      userId: user.id,
      email: user.email,
      deviceHash: body.deviceHash || null,
      eventType: "login",
      path: "/auth",
    });

    const res = NextResponse.json({ ok: true, user: { id: user.id, email: user.email, name: user.name } });
    res.cookies.delete("pp_user_2fa");
    res.cookies.set(USER_SESSION_COOKIE, rawSession, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
    return res;
  }

  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  if (body.action === "setup") {
    if (user.totpEnabled) {
      return NextResponse.json(
        { error: "Two-factor authentication is already enabled. Disable it with your current authenticator code first." },
        { status: 400 }
      );
    }
    const secret = generateTotpSecret();
    const uri = otpauthURL(secret, user.email, "Prepress");
    const qrDataUrl = await QRCode.toDataURL(uri, { width: 220, margin: 1 });
    await pool.query(
      `UPDATE users SET totp_pending_secret = $1, updated_at = now() WHERE id = $2`,
      [secret, user.id]
    );
    return NextResponse.json({ secret, qrDataUrl });
  }

  if (body.action === "enable") {
    if (user.totpEnabled) {
      return NextResponse.json({ error: "Two-factor authentication is already active." }, { status: 400 });
    }
    const row = await pool.query(`SELECT totp_pending_secret FROM users WHERE id = $1`, [user.id]);
    const pendingSecret = row.rows[0]?.totp_pending_secret as string | null;
    if (!pendingSecret || !verifyTotp(pendingSecret, body.code || "")) {
      return NextResponse.json({ error: "Invalid 6-digit code. Check your authenticator app." }, { status: 400 });
    }
    await pool.query(
      `UPDATE users SET totp_enabled = true, totp_secret = $1, totp_pending_secret = NULL, updated_at = now() WHERE id = $2`,
      [pendingSecret, user.id]
    );
    return NextResponse.json({ ok: true, enabled: true });
  }

  if (body.action === "disable") {
    const row = await pool.query(`SELECT totp_secret, totp_enabled FROM users WHERE id = $1`, [user.id]);
    const existing = row.rows[0];
    if (existing?.totp_enabled && existing?.totp_secret) {
      if (!verifyTotp(existing.totp_secret, body.code || "")) {
        return NextResponse.json(
          { error: "Enter a valid 6-digit code from your authenticator app to turn off 2FA." },
          { status: 400 }
        );
      }
    }
    await pool.query(
      `UPDATE users SET totp_enabled = false, totp_secret = NULL, totp_pending_secret = NULL, updated_at = now() WHERE id = $1`,
      [user.id]
    );
    const currentRaw = req.cookies.get(USER_SESSION_COOKIE)?.value;
    if (currentRaw) {
      await pool.query(
        `DELETE FROM user_sessions WHERE user_id = $1 AND token_hash <> $2`,
        [user.id, hashToken(currentRaw)]
      );
    }
    return NextResponse.json({ ok: true, enabled: false });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
