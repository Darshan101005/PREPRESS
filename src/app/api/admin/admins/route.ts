import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import {
  ADMIN_SESSION_COOKIE,
  getCurrentAdmin,
  hashPassword,
  hashToken,
  isSuperAdminRole,
} from "@/lib/server/auth";

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(
    `SELECT id, email, name, role, is_active, totp_enabled, last_login_at, created_at
     FROM admin_users
     ORDER BY CASE WHEN role = 'super_admin' THEN 0 ELSE 1 END, created_at ASC`
  );

  return NextResponse.json({
    currentAdmin: admin,
    admins: res.rows.map((r) => ({
      id: Number(r.id),
      email: r.email,
      name: r.name,
      role: r.role,
      isActive: Boolean(r.is_active),
      totpEnabled: Boolean(r.totp_enabled),
      lastLoginAt: r.last_login_at,
      createdAt: r.created_at,
    })),
  });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  if (!isSuperAdminRole(admin.role)) {
    return NextResponse.json(
      { error: "Only the Superadmin can enroll new administrators." },
      { status: 403 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    name?: string;
    password?: string;
  };
  const email = (body.email || "").trim().toLowerCase();
  const name = (body.name || "").trim().slice(0, 80);
  const password = body.password || "";

  if (!email.includes("@") || name.length < 2 || password.length < 8) {
    return NextResponse.json(
      { error: "Provide a valid email, name, and password of at least 8 characters." },
      { status: 400 }
    );
  }

  await ensureSchema();
  const pool = getPool();
  const dup = await pool.query(`SELECT id FROM admin_users WHERE lower(email) = lower($1)`, [email]);
  if (dup.rows.length > 0) {
    return NextResponse.json({ error: "An administrator with this email already exists." }, { status: 409 });
  }

  const hash = await hashPassword(password);
  const inserted = await pool.query(
    `INSERT INTO admin_users (email, name, password_hash, role, is_active)
     VALUES ($1, $2, $3, 'admin', true)
     RETURNING id, email, name, role, is_active, totp_enabled, created_at`,
    [email, name, hash]
  );

  return NextResponse.json({ ok: true, admin: inserted.rows[0] }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    id?: number;
    name?: string;
    password?: string;
    isActive?: boolean;
  };
  const targetId = Number(body.id);
  if (!Number.isInteger(targetId)) {
    return NextResponse.json({ error: "Valid administrator ID is required." }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();
  const targetRes = await pool.query(
    `SELECT id, email, name, role, is_active FROM admin_users WHERE id = $1`,
    [targetId]
  );
  if (targetRes.rows.length === 0) {
    return NextResponse.json({ error: "Administrator not found." }, { status: 404 });
  }
  const target = targetRes.rows[0];

  const isSelf = target.id === admin.id;
  if (!isSelf && !isSuperAdminRole(admin.role)) {
    return NextResponse.json(
      { error: "Only the Superadmin can edit or pause other administrators." },
      { status: 403 }
    );
  }

  if (body.isActive !== undefined) {
    if (isSelf) {
      return NextResponse.json({ error: "You cannot pause your own administrator account." }, { status: 400 });
    }
    if (isSuperAdminRole(target.role)) {
      return NextResponse.json({ error: "The Superadmin account cannot be paused." }, { status: 403 });
    }
    await pool.query(
      `UPDATE admin_users SET is_active = $1, updated_at = now() WHERE id = $2`,
      [Boolean(body.isActive), targetId]
    );
    if (!body.isActive) {
      await pool.query(`DELETE FROM admin_sessions WHERE admin_id = $1`, [targetId]);
    }
  }

  if (body.name && body.name.trim().length >= 2) {
    await pool.query(
      `UPDATE admin_users SET name = $1, updated_at = now() WHERE id = $2`,
      [body.name.trim().slice(0, 80), targetId]
    );
  }

  if (body.password && body.password.length >= 8) {
    const hash = await hashPassword(body.password);
    await pool.query(
      `UPDATE admin_users SET password_hash = $1, updated_at = now() WHERE id = $2`,
      [hash, targetId]
    );
    if (isSelf) {
      const currentRaw = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
      if (currentRaw) {
        await pool.query(
          `DELETE FROM admin_sessions WHERE admin_id = $1 AND token_hash <> $2`,
          [targetId, hashToken(currentRaw)]
        );
      }
    } else {
      await pool.query(`DELETE FROM admin_sessions WHERE admin_id = $1`, [targetId]);
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  if (!isSuperAdminRole(admin.role)) {
    return NextResponse.json(
      { error: "Only the Superadmin can remove administrators." },
      { status: 403 }
    );
  }

  const targetId = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(targetId)) {
    return NextResponse.json({ error: "Valid administrator ID is required." }, { status: 400 });
  }

  if (targetId === admin.id) {
    return NextResponse.json({ error: "You cannot delete your own administrator account." }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();
  const targetRes = await pool.query(`SELECT id, role FROM admin_users WHERE id = $1`, [targetId]);
  if (targetRes.rows.length === 0) {
    return NextResponse.json({ error: "Administrator not found." }, { status: 404 });
  }
  if (isSuperAdminRole(targetRes.rows[0].role)) {
    return NextResponse.json({ error: "The Superadmin account cannot be deleted." }, { status: 403 });
  }

  await pool.query(`DELETE FROM admin_users WHERE id = $1`, [targetId]);
  return NextResponse.json({ ok: true });
}
