import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { hashPassword, hashToken } from "@/lib/server/auth";
import { evaluatePasswordRules, normalizeDisplayName } from "@/lib/password-policy";
import { validateLegitimateEmail } from "@/lib/server/email-validator";
import { getSiteSettings } from "@/lib/server/site-settings";
import { lookupGeoIp, parseDeviceLabel } from "@/lib/server/ip-intel";
import {
  buildOtpEmailHtml,
  formatUserLocalTime,
  sendTransactionalEmail,
} from "@/lib/server/email";

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database connection is not configured yet." },
      { status: 503 }
    );
  }

  const siteSettings = await getSiteSettings();
  if (!siteSettings.site.allowNewSignups) {
    return NextResponse.json(
      { error: "New registrations are temporarily paused by the administrator." },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    email?: string;
    password?: string;
    timezone?: string;
  };

  const name = normalizeDisplayName(body.name || "");
  const password = body.password || "";
  const timezone = (body.timezone || "UTC").trim();

  if (name.length < 2) {
    return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
  }
  const pwCheck = evaluatePasswordRules(password);
  if (!pwCheck.allMet) {
    return NextResponse.json(
      { error: pwCheck.error || "Password does not meet security requirements." },
      { status: 400 }
    );
  }

  const emailCheck = await validateLegitimateEmail(body.email || "");
  if (!emailCheck.ok) {
    return NextResponse.json({ error: emailCheck.error }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();

  const existing = await pool.query(`SELECT id, email_verified FROM users WHERE lower(email) = lower($1)`, [
    emailCheck.email,
  ]);
  if (existing.rows.length > 0) {
    return NextResponse.json(
      { error: "An account with this email already exists. Please sign in instead." },
      { status: 409 }
    );
  }

  const recentOtp = await pool.query(
    `SELECT created_at FROM email_otps
     WHERE email = $1 AND purpose = 'signup' AND created_at > now() - interval '45 seconds'
     ORDER BY created_at DESC LIMIT 1`,
    [emailCheck.email]
  );
  if (recentOtp.rows.length > 0) {
    return NextResponse.json(
      { error: "Please wait 45 seconds before requesting another verification code." },
      { status: 429 }
    );
  }

  const otp = String(crypto.randomInt(100000, 999999));
  const codeHash = hashToken(otp);
  const passwordHash = await hashPassword(password);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await pool.query(
    `INSERT INTO email_otps (email, purpose, code_hash, payload_json, expires_at)
     VALUES ($1, 'signup', $2, $3, $4)`,
    [
      emailCheck.email,
      codeHash,
      JSON.stringify({ name, passwordHash, timezone }),
      expiresAt.toISOString(),
    ]
  );

  const ua = req.headers.get("user-agent") || "";
  const dev = parseDeviceLabel(ua);
  const geo = await lookupGeoIp(req);
  const location = [geo.city, geo.region, geo.country].filter(Boolean).join(", ") || "Unknown location";
  const ipStr = geo.ipv4 || geo.ipv6 || "Unavailable";
  const effectiveTz = timezone !== "UTC" ? timezone : geo.timezoneId || "UTC";

  const html = buildOtpEmailHtml({
    name,
    otp,
    purpose: "signup",
    meta: {
      device: dev.label,
      ip: ipStr,
      location,
      localTime: formatUserLocalTime(effectiveTz),
    },
  });

  const sent = await sendTransactionalEmail({
    to: emailCheck.email,
    subject: `${otp} is your Prepress verification code`,
    html,
  });

  if (!sent.ok) {
    return NextResponse.json(
      {
        error: sent.error || "Could not deliver verification email. Please try again shortly.",
      },
      { status: 502 }
    );
  }

  return NextResponse.json({
    ok: true,
    email: emailCheck.email,
    message: "Verification code sent to your email address.",
  });
}
