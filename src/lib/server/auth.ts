import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { ensureSchema, getPool, isDatabaseConfigured } from "./db";
import { normalizePlanTier, PlanTier } from "../plans";

export const USER_SESSION_COOKIE = "pp_session";
export const ADMIN_SESSION_COOKIE = "pp_admin_session";
export const ADMIN_2FA_COOKIE = "pp_admin_2fa";
export const DEVICE_ID_COOKIE = "pp_did";
export const TZ_COOKIE = "pp_tz";

function getSecret(): string {
  const s = process.env.AUTH_SECRET?.trim();
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be configured in production.");
  }
  return "prepress-dev-secret-change-in-env";
}

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export interface AuthUserRecord {
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
  planTier: PlanTier;
  billingCycle: string;
  monthlyRunsUsed: number;
  monthlyCycleStart: string;
  planStartedAt: string | null;
  planExpiresAt: string | null;
  activeOrderRef: string | null;
  greenCoins: number;
  bonusRuns: number;
  timezone: string;
  banned: boolean;
  banReason: string | null;
  totpEnabled: boolean;
  hasPassword: boolean;
  googleConnected: boolean;
  googleEmail: string | null;
  createdAt: string;
}

export interface AdminRecord {
  id: number;
  email: string;
  name: string;
  role: "super_admin" | "admin";
  isActive: boolean;
  totpEnabled: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export async function createUserSession(params: {
  userId: string;
  ip: string | null;
  userAgent: string | null;
  deviceLabel: string;
  timezone: string;
}): Promise<string> {
  await ensureSchema();
  const pool = getPool();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO user_sessions (user_id, token_hash, ip, user_agent, device_label, timezone, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      params.userId,
      tokenHash,
      params.ip,
      params.userAgent,
      params.deviceLabel,
      params.timezone,
      expiresAt.toISOString(),
    ]
  );

  return rawToken;
}

export async function getCurrentUser(): Promise<AuthUserRecord | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const store = await cookies();
    const raw = store.get(USER_SESSION_COOKIE)?.value;
    if (!raw) return null;

    await ensureSchema();
    const pool = getPool();
    const tokenHash = hashToken(raw);

    const res = await pool.query(
      `SELECT u.id, u.email, u.name, u.password_hash, u.email_verified, u.plan_tier, u.billing_cycle,
              u.monthly_runs_used, u.monthly_cycle_start, u.plan_started_at, u.plan_expires_at, u.active_order_ref,
              u.green_coins, u.bonus_runs,
              u.timezone, u.banned, u.ban_reason, u.totp_enabled, u.created_at,
              gi.provider_email AS google_email
       FROM user_sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN user_identities gi ON gi.user_id = u.id AND gi.provider = 'google'
       WHERE s.token_hash = $1 AND s.expires_at > now()
       LIMIT 1`,
      [tokenHash]
    );

    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    if (r.banned) return null;

    const rawTier = normalizePlanTier(r.plan_tier);
    const expMs = r.plan_expires_at ? Date.parse(r.plan_expires_at) : NaN;
    const isExpiredPaid =
      (rawTier === "pro" || rawTier === "business") &&
      Number.isFinite(expMs) &&
      Date.now() >= expMs;

    if (isExpiredPaid) {
      await pool
        .query(
          `UPDATE users
           SET plan_tier = 'free',
               billing_cycle = 'monthly',
               monthly_runs_used = 0,
               plan_expires_at = NULL,
               active_order_ref = NULL,
               updated_at = now()
           WHERE id = $1 AND plan_expires_at IS NOT NULL AND plan_expires_at <= now()`,
          [r.id]
        )
        .catch(() => {});
    }

    return {
      id: r.id,
      email: r.email,
      name: String(r.name || "").trim().toUpperCase(),
      emailVerified: Boolean(r.email_verified),
      planTier: isExpiredPaid ? "free" : rawTier,
      billingCycle: isExpiredPaid ? "monthly" : r.billing_cycle || "monthly",
      monthlyRunsUsed: isExpiredPaid ? 0 : Number(r.monthly_runs_used || 0),
      monthlyCycleStart: r.monthly_cycle_start,
      planStartedAt: isExpiredPaid ? null : r.plan_started_at || null,
      planExpiresAt: isExpiredPaid ? null : r.plan_expires_at || null,
      activeOrderRef: isExpiredPaid ? null : r.active_order_ref || null,
      greenCoins: Number(r.green_coins || 0),
      bonusRuns: Number(r.bonus_runs || 0),
      timezone: r.timezone || "UTC",
      banned: Boolean(r.banned),
      banReason: r.ban_reason || null,
      totpEnabled: Boolean(r.totp_enabled),
      hasPassword: Boolean(r.password_hash),
      googleConnected: Boolean(r.google_email),
      googleEmail: r.google_email || null,
      createdAt: r.created_at,
    };
  } catch {
    return null;
  }
}

export async function getCurrentSessionTokenHash(): Promise<string | null> {
  try {
    const store = await cookies();
    const raw = store.get(USER_SESSION_COOKIE)?.value;
    if (!raw) return null;
    return hashToken(raw);
  } catch {
    return null;
  }
}

export async function revokeCurrentUserSession(): Promise<void> {
  if (!isDatabaseConfigured()) return;
  try {
    const store = await cookies();
    const raw = store.get(USER_SESSION_COOKIE)?.value;
    if (!raw) return;
    await ensureSchema();
    const pool = getPool();
    await pool.query(`DELETE FROM user_sessions WHERE token_hash = $1`, [hashToken(raw)]);
  } catch {}
}

export async function createAdminSession(params: {
  adminId: number;
  ip: string | null;
  deviceLabel: string;
}): Promise<string> {
  await ensureSchema();
  const pool = getPool();
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  await pool.query(
    `INSERT INTO admin_sessions (admin_id, token_hash, ip, device_label, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [params.adminId, tokenHash, params.ip, params.deviceLabel, expiresAt.toISOString()]
  );
  await pool.query(`UPDATE admin_users SET last_login_at = now() WHERE id = $1`, [params.adminId]);

  return rawToken;
}

export async function getCurrentAdmin(): Promise<AdminRecord | null> {
  if (!isDatabaseConfigured()) return null;
  try {
    const store = await cookies();
    const raw = store.get(ADMIN_SESSION_COOKIE)?.value;
    if (!raw) return null;

    await ensureSchema();
    const pool = getPool();
    const res = await pool.query(
      `SELECT a.id, a.email, a.name, a.role, a.is_active, a.totp_enabled, a.last_login_at, a.created_at
       FROM admin_sessions s
       JOIN admin_users a ON a.id = s.admin_id
       WHERE s.token_hash = $1 AND s.expires_at > now() AND a.is_active = true
       LIMIT 1`,
      [hashToken(raw)]
    );

    if (res.rows.length === 0) return null;
    const r = res.rows[0];
    return {
      id: r.id,
      email: r.email,
      name: r.name,
      role: r.role === "super_admin" ? "super_admin" : "admin",
      isActive: Boolean(r.is_active),
      totpEnabled: Boolean(r.totp_enabled),
      lastLoginAt: r.last_login_at || null,
      createdAt: r.created_at,
    };
  } catch {
    return null;
  }
}

export function signPendingAdmin2fa(adminId: number): string {
  return jwt.sign({ adminId, step: "2fa" }, getSecret(), { expiresIn: "5m" });
}

export function verifyPendingAdmin2fa(token: string): { adminId: number } | null {
  try {
    const decoded = jwt.verify(token, getSecret()) as jwt.JwtPayload;
    if (decoded?.step === "2fa" && typeof decoded.adminId === "number") {
      return { adminId: decoded.adminId };
    }
    return null;
  } catch {
    return null;
  }
}

export function signPendingUser2fa(userId: string): string {
  return jwt.sign({ userId, step: "user_2fa" }, getSecret(), { expiresIn: "5m" });
}

export function verifyPendingUser2fa(token: string): { userId: string } | null {
  try {
    const decoded = jwt.verify(token, getSecret()) as jwt.JwtPayload;
    if (decoded?.step === "user_2fa" && typeof decoded.userId === "string") {
      return { userId: decoded.userId };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getViewerTimeZoneFromCookies(): Promise<string> {
  try {
    const store = await cookies();
    const raw = store.get(TZ_COOKIE)?.value;
    if (raw) {
      const decoded = decodeURIComponent(raw);
      Intl.DateTimeFormat(undefined, { timeZone: decoded });
      return decoded;
    }
  } catch {}
  return "UTC";
}

export function getLocalDayKey(timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === "year")?.value || "2026";
    const m = parts.find((p) => p.type === "month")?.value || "01";
    const d = parts.find((p) => p.type === "day")?.value || "01";
    return `${y}-${m}-${d}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function isSuperAdminRole(role?: string | null): boolean {
  return role === "super_admin";
}
