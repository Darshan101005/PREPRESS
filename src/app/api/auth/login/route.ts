import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import {
  ADMIN_2FA_COOKIE,
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  createUserSession,
  signPendingAdmin2fa,
  signPendingUser2fa,
  USER_SESSION_COOKIE,
  verifyPassword,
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

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database connection is not configured yet." },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    deviceHash?: string;
    timezone?: string;
  };

  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";

  if (!email || !password) {
    return NextResponse.json({ error: "Enter both email and password." }, { status: 400 });
  }

  try {
  await ensureSchema();
  const pool = getPool();

  const adminRes = await pool.query(
    `SELECT id, email, name, password_hash, role, is_active, totp_enabled
     FROM admin_users WHERE lower(email) = lower($1) LIMIT 1`,
    [email]
  );

  if (adminRes.rows.length > 0) {
    const adminRow = adminRes.rows[0];
    const adminValid = await verifyPassword(password, adminRow.password_hash);
    if (adminValid) {
      if (!adminRow.is_active) {
        return NextResponse.json(
          { error: "This account is currently paused." },
          { status: 403 }
        );
      }

      if (adminRow.totp_enabled) {
        const pendingToken = signPendingAdmin2fa(Number(adminRow.id));
        const res = NextResponse.json({ ok: true, requires2fa: true, isAdmin: true });
        res.cookies.set(ADMIN_2FA_COOKIE, pendingToken, {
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
      const token = await createAdminSession({
        adminId: Number(adminRow.id),
        ip: geo.ipv4 || geo.ipv6,
        deviceLabel: dev.label,
      });

      void recordActivityEvent({
        req,
        email: adminRow.email,
        deviceHash: body.deviceHash || null,
        eventType: "admin_login",
        path: "/auth",
      });

      const res = NextResponse.json({
        ok: true,
        isAdmin: true,
        redirectTo: "/admin",
        admin: {
          id: adminRow.id,
          email: adminRow.email,
          name: adminRow.name,
          role: adminRow.role,
        },
      });
      res.cookies.set(ADMIN_SESSION_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
      return res;
    }
  }

  const userRes = await pool.query(
    `SELECT id, email, name, password_hash, email_verified, banned, ban_reason, totp_enabled, timezone
     FROM users WHERE lower(email) = lower($1) LIMIT 1`,
    [email]
  );

  if (userRes.rows.length === 0) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const user = userRes.rows[0];
  if (user.banned) {
    return NextResponse.json(
      { error: user.ban_reason || "This account has been suspended by an administrator." },
      { status: 403 }
    );
  }

  if (!user.password_hash) {
    return NextResponse.json(
      { error: "This account uses Google Sign-In. Click Continue with Google to sign in." },
      { status: 400 }
    );
  }

  const valid = await verifyPassword(password, user.password_hash);
  if (!valid) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  if (user.totp_enabled) {
    const pendingToken = signPendingUser2fa(user.id);
    const res = NextResponse.json({ ok: true, requires2fa: true });
    res.cookies.set("pp_user_2fa", pendingToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 300,
    });
    return res;
  }

  const tz = body.timezone || user.timezone || "UTC";
  if (body.timezone) {
    await pool.query(`UPDATE users SET timezone = $1, last_seen_at = now() WHERE id = $2`, [
      body.timezone,
      user.id,
    ]);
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
    eventType: "login",
    path: "/auth",
  });

  void sendTransactionalEmail({
    to: user.email,
    subject: "New sign-in to your Prepress account",
    html: buildLoginAlertEmailHtml({
      name: user.name,
      method: "Email & Password",
      meta: {
        device: dev.label,
        ip: ipStr,
        location,
        localTime: formatUserLocalTime(tz !== "UTC" ? tz : geo.timezoneId || "UTC"),
      },
    }),
  });

  const res = NextResponse.json({
    ok: true,
    user: { id: user.id, email: user.email, name: user.name },
  });
  res.cookies.set(USER_SESSION_COOKIE, rawSession, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 60 * 60,
  });
  return res;
  } catch (err) {
    console.error("Login route error:", err);
    return NextResponse.json(
      { error: "Temporary database connection issue. Please try again in a moment." },
      { status: 503 }
    );
  }
}
