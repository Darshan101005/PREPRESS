import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import {
  ADMIN_2FA_COOKIE,
  ADMIN_SESSION_COOKIE,
  createAdminSession,
  signPendingAdmin2fa,
  verifyPassword,
} from "@/lib/server/auth";
import {
  isChennaiLocation,
  lookupGeoIp,
  parseDeviceLabel,
  recordActivityEvent,
} from "@/lib/server/ip-intel";

export async function POST(req: NextRequest) {
  const geoCheck = await lookupGeoIp(req);
  if (!isChennaiLocation(geoCheck)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Database connection is not configured yet." },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
  };
  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";

  if (!email || !password) {
    return NextResponse.json({ error: "Enter both admin email and password." }, { status: 400 });
  }

  try {
  await ensureSchema();
  const pool = getPool();

  const res = await pool.query(
    `SELECT id, email, name, password_hash, role, is_active, totp_enabled
     FROM admin_users WHERE lower(email) = lower($1) LIMIT 1`,
    [email]
  );

  if (res.rows.length === 0) {
    return NextResponse.json({ error: "Invalid administrator credentials." }, { status: 401 });
  }

  const admin = res.rows[0];
  if (!admin.is_active) {
    return NextResponse.json(
      { error: "This administrator account is currently paused." },
      { status: 403 }
    );
  }

  const valid = await verifyPassword(password, admin.password_hash);
  if (!valid) {
    return NextResponse.json({ error: "Invalid administrator credentials." }, { status: 401 });
  }

  if (admin.totp_enabled) {
    const pendingToken = signPendingAdmin2fa(Number(admin.id));
    const response = NextResponse.json({ ok: true, requires2fa: true });
    response.cookies.set(ADMIN_2FA_COOKIE, pendingToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 300,
    });
    return response;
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

  const response = NextResponse.json({
    ok: true,
    admin: {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
    },
  });
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
  } catch (err) {
    console.error("Admin login route error:", err);
    return NextResponse.json(
      { error: "Temporary database connection issue. Please try again in a moment." },
      { status: 503 }
    );
  }
}
