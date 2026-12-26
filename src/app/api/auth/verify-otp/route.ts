import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import {
  createUserSession,
  hashToken,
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

function timingSafeHexEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database connection is not configured yet." },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    code?: string;
    deviceHash?: string;
    timezone?: string;
  };

  const email = (body.email || "").trim().toLowerCase();
  const code = (body.code || "").replace(/\D/g, "").slice(0, 6);

  if (!email || code.length !== 6) {
    return NextResponse.json({ error: "Enter the 6-digit verification code." }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();
  const client = await pool.connect();

  let user: { id: string; email: string; name: string; plan_tier: string; green_coins: number } | null = null;
  let tz = "UTC";

  try {
    await client.query("BEGIN");

    const otpRes = await client.query(
      `SELECT id, code_hash, payload_json, attempts, expires_at, consumed_at
       FROM email_otps
       WHERE email = $1 AND purpose = 'signup' AND consumed_at IS NULL
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [email]
    );

    if (otpRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Verification code not found or already used. Please request a new code." },
        { status: 400 }
      );
    }

    const otpRow = otpRes.rows[0];
    if (new Date(otpRow.expires_at).getTime() < Date.now()) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Verification code has expired. Please request a new code." },
        { status: 400 }
      );
    }
    if (Number(otpRow.attempts) >= 5) {
      await client.query("ROLLBACK");
      return NextResponse.json(
        { error: "Too many incorrect attempts. Please request a new verification code." },
        { status: 429 }
      );
    }

    if (!timingSafeHexEqual(String(otpRow.code_hash || ""), hashToken(code))) {
      await client.query(`UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1`, [otpRow.id]);
      await client.query("COMMIT");
      return NextResponse.json({ error: "Incorrect verification code." }, { status: 400 });
    }

    const existingUser = await client.query(
      `SELECT id FROM users WHERE lower(email) = lower($1) LIMIT 1`,
      [email]
    );
    if (existingUser.rows.length > 0) {
      await client.query(`UPDATE email_otps SET consumed_at = now() WHERE id = $1`, [otpRow.id]);
      await client.query("COMMIT");
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in instead." },
        { status: 409 }
      );
    }

    const payload = otpRow.payload_json as {
      name: string;
      passwordHash: string;
      timezone?: string;
    };
    tz = body.timezone || payload.timezone || "UTC";

    let carryoverCoins = 0;
    if (body.deviceHash) {
      const anonWallet = await client.query(
        `SELECT green_coins FROM anonymous_wallets WHERE device_hash = $1 FOR UPDATE`,
        [body.deviceHash]
      );
      if (anonWallet.rows.length > 0) {
        carryoverCoins = Math.max(0, Number(anonWallet.rows[0].green_coins || 0));
      }
    }

    const normalizedName = (payload.name || "").trim().replace(/\s+/g, " ").slice(0, 80).toUpperCase();

    const userRes = await client.query(
      `INSERT INTO users (email, name, password_hash, email_verified, plan_tier, green_coins, timezone)
       VALUES ($1, $2, $3, true, 'free', $4, $5)
       RETURNING id, email, name, plan_tier, green_coins`,
      [email, normalizedName, payload.passwordHash, carryoverCoins, tz]
    );
    user = userRes.rows[0];

    await client.query(`UPDATE email_otps SET consumed_at = now() WHERE id = $1`, [otpRow.id]);
    await client.query(
      `INSERT INTO user_identities (user_id, provider, provider_user_id, provider_email)
       VALUES ($1, 'password', $2, $2)
       ON CONFLICT (user_id, provider) DO NOTHING`,
      [user!.id, email]
    );

    if (body.deviceHash && carryoverCoins > 0) {
      await client.query(`UPDATE anonymous_wallets SET green_coins = 0 WHERE device_hash = $1`, [
        body.deviceHash,
      ]);
      await client.query(
        `INSERT INTO coin_ledger (user_id, device_hash, delta, balance_after, reason, tool_slug, description)
         VALUES ($1, $2, $3, $3, 'wallet_merge', 'auth', 'Transferred device Green Coins on account verification')`,
        [user!.id, body.deviceHash, carryoverCoins]
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Verify OTP error:", err);
    return NextResponse.json({ error: "Could not complete signup verification." }, { status: 500 });
  } finally {
    client.release();
  }

  if (!user) {
    return NextResponse.json({ error: "Could not complete signup verification." }, { status: 500 });
  }

  const ua = req.headers.get("user-agent") || "";
  const dev = parseDeviceLabel(ua);
  const geo = await lookupGeoIp(req);
  const ipStr = geo.ipv4 || geo.ipv6 || "Unavailable";
  const location = [geo.city, geo.region, geo.country].filter(Boolean).join(", ") || "Unknown location";

  const rawSession = await createUserSession({
    userId: user.id,
    ip: geo.ipv4 || geo.ipv6,
    userAgent: ua,
    deviceLabel: dev.label,
    timezone: tz,
  });

  void recordActivityEvent({
    req,
    userId: user.id,
    email: user.email,
    deviceHash: body.deviceHash || null,
    eventType: "signup",
    path: "/auth",
  });

  void sendTransactionalEmail({
    to: user.email,
    subject: "Welcome to Prepress: Account Verified",
    html: buildLoginAlertEmailHtml({
      name: user.name,
      method: "Email & Password (Verified)",
      meta: {
        device: dev.label,
        ip: ipStr,
        location,
        localTime: formatUserLocalTime(tz !== "UTC" ? tz : geo.timezoneId || "UTC"),
      },
    }),
  });

  const res = NextResponse.json({ ok: true, user });
  res.cookies.set(USER_SESSION_COOKIE, rawSession, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
  return res;
}
