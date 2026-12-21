import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import {
  getCurrentSessionTokenHash,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from "@/lib/server/auth";
import { evaluatePasswordRules, normalizeDisplayName } from "@/lib/password-policy";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ user: null, dbConfigured: false });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null, dbConfigured: true });
  }

  const currentHash = await getCurrentSessionTokenHash();
  await ensureSchema();
  const pool = getPool();
  const [sessionsRes, identitiesRes] = await Promise.all([
    pool.query(
      `SELECT id, token_hash, ip, device_label, timezone, created_at, expires_at
       FROM user_sessions
       WHERE user_id = $1 AND expires_at > now()
       ORDER BY created_at DESC
       LIMIT 20`,
      [user.id]
    ),
    pool.query(
      `SELECT provider, provider_email, linked_at
       FROM user_identities
       WHERE user_id = $1
       ORDER BY linked_at ASC`,
      [user.id]
    ),
  ]);

  const sessions = sessionsRes.rows.map((s) => ({
    id: s.id,
    ip: s.ip,
    device_label: s.device_label,
    timezone: s.timezone,
    created_at: s.created_at,
    expires_at: s.expires_at,
    current: Boolean(currentHash && s.token_hash === currentHash),
  }));

  return NextResponse.json({
    dbConfigured: true,
    user,
    identities: identitiesRes.rows,
    sessions,
  });
}

export async function PATCH(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not connected yet." }, { status: 503 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    timezone?: string;
    currentPassword?: string;
    newPassword?: string;
  };

  await ensureSchema();
  const pool = getPool();

  if (body.newPassword !== undefined) {
    const pwCheck = evaluatePasswordRules(body.newPassword);
    if (!pwCheck.allMet) {
      return NextResponse.json(
        { error: pwCheck.error || "Password does not meet security requirements." },
        { status: 400 }
      );
    }
    const row = await pool.query(`SELECT password_hash FROM users WHERE id = $1`, [user.id]);
    const existingHash = row.rows[0]?.password_hash as string | null;
    if (existingHash) {
      if (!body.currentPassword) {
        return NextResponse.json(
          { error: "Enter your current password to set a new one." },
          { status: 400 }
        );
      }
      const valid = await verifyPassword(body.currentPassword, existingHash);
      if (!valid) {
        return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
      }
    }
    const nextHash = await hashPassword(body.newPassword);
    await pool.query(
      `UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2`,
      [nextHash, user.id]
    );
    await pool.query(
      `INSERT INTO user_identities (user_id, provider, provider_user_id, provider_email)
       VALUES ($1, 'password', $2, $2)
       ON CONFLICT (user_id, provider) DO NOTHING`,
      [user.id, user.email]
    );

    const currentHash = await getCurrentSessionTokenHash();
    if (currentHash) {
      await pool.query(
        `DELETE FROM user_sessions WHERE user_id = $1 AND token_hash <> $2`,
        [user.id, currentHash]
      );
    }
  }

  if (body.name !== undefined || body.timezone !== undefined) {
    const cleanName = normalizeDisplayName(body.name ?? user.name) || user.name.toUpperCase();
    let cleanTz = user.timezone || "UTC";
    if (body.timezone) {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: body.timezone });
        cleanTz = body.timezone;
      } catch {}
    }
    await pool.query(
      `UPDATE users SET name = $1, timezone = $2, updated_at = now() WHERE id = $3`,
      [cleanName, cleanTz, user.id]
    );
  }

  const refreshed = await getCurrentUser();
  return NextResponse.json({ ok: true, user: refreshed });
}
