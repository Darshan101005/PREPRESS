import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import {
  ADMIN_2FA_COOKIE,
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  getCurrentAdmin,
  hashToken,
  verifyPendingAdmin2fa,
} from "@/lib/server/auth";
import { generateTotpSecret, otpauthURL, verifyTotp } from "@/lib/server/totp";
import { lookupGeoIp, parseDeviceLabel, recordActivityEvent } from "@/lib/server/ip-intel";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  return NextResponse.json({ enabled: admin.totpEnabled });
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
  };

  if (body.action === "verify-login") {
    const pendingCookie = req.cookies.get(ADMIN_2FA_COOKIE)?.value;
    const pending = pendingCookie ? verifyPendingAdmin2fa(pendingCookie) : null;
    if (!pending) {
      return NextResponse.json({ error: "2FA session expired. Sign in again." }, { status: 401 });
    }
    const row = await pool.query(
      `SELECT id, email, name, role, is_active, totp_secret FROM admin_users WHERE id = $1`,
      [pending.adminId]
    );
    const admin = row.rows[0];
    if (!admin || !admin.is_active || !verifyTotp(admin.totp_secret, body.code || "")) {
      return NextResponse.json({ error: "Invalid 6-digit authenticator code." }, { status: 400 });
    }
    const ua = req.headers.get("user-agent") || "";
    const dev = parseDeviceLabel(ua);
    const geo = await lookupGeoIp(req);
    const token = await createAdminSession({
      adminId: Number(admin.id),
      ip: geo.ipv4 || geo.ipv6,
      deviceLabel: dev.label,
    });
    void recordActivityEvent({
      req,
      email: admin.email,
      eventType: "admin_login",
      path: "/admin",
    });

    const res = NextResponse.json({
      ok: true,
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
    });
    res.cookies.delete(ADMIN_2FA_COOKIE);
    res.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });
    return res;
  }

  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  if (body.action === "setup") {
    if (admin.totpEnabled) {
      return NextResponse.json(
        { error: "Admin 2FA is already enabled. Verify your current authenticator code to disable it first." },
        { status: 400 }
      );
    }
    const secret = generateTotpSecret();
    const uri = otpauthURL(secret, admin.email, "Prepress Admin");
    const qrDataUrl = await QRCode.toDataURL(uri, { width: 220, margin: 1 });
    await pool.query(
      `UPDATE admin_users SET totp_pending_secret = $1, updated_at = now() WHERE id = $2`,
      [secret, admin.id]
    );
    return NextResponse.json({ secret, qrDataUrl });
  }

  if (body.action === "enable") {
    if (admin.totpEnabled) {
      return NextResponse.json({ error: "Admin 2FA is already active." }, { status: 400 });
    }
    const row = await pool.query(`SELECT totp_pending_secret FROM admin_users WHERE id = $1`, [
      admin.id,
    ]);
    const pendingSecret = row.rows[0]?.totp_pending_secret as string | null;
    if (!pendingSecret || !verifyTotp(pendingSecret, body.code || "")) {
      return NextResponse.json({ error: "Invalid 6-digit code." }, { status: 400 });
    }
    await pool.query(
      `UPDATE admin_users SET totp_enabled = true, totp_secret = $1, totp_pending_secret = NULL, updated_at = now() WHERE id = $2`,
      [pendingSecret, admin.id]
    );
    return NextResponse.json({ ok: true, enabled: true });
  }

  if (body.action === "disable") {
    const row = await pool.query(
      `SELECT totp_secret, totp_enabled FROM admin_users WHERE id = $1`,
      [admin.id]
    );
    const existing = row.rows[0];
    if (existing?.totp_enabled && existing?.totp_secret) {
      if (!verifyTotp(existing.totp_secret, body.code || "")) {
        return NextResponse.json(
          { error: "Enter a valid 6-digit authenticator code to disable Admin 2FA." },
          { status: 400 }
        );
      }
    }
    await pool.query(
      `UPDATE admin_users SET totp_enabled = false, totp_secret = NULL, totp_pending_secret = NULL, updated_at = now() WHERE id = $1`,
      [admin.id]
    );
    const currentRaw = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    if (currentRaw) {
      await pool.query(
        `DELETE FROM admin_sessions WHERE admin_id = $1 AND token_hash <> $2`,
        [admin.id, hashToken(currentRaw)]
      );
    }
    return NextResponse.json({ ok: true, enabled: false });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
