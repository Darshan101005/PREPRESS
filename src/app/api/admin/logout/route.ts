import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { ADMIN_2FA_COOKIE, ADMIN_SESSION_COOKIE, hashToken } from "@/lib/server/auth";

export async function POST(req: NextRequest) {
  const raw = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (raw && isDatabaseConfigured()) {
    try {
      await ensureSchema();
      const pool = getPool();
      await pool.query(`DELETE FROM admin_sessions WHERE token_hash = $1`, [hashToken(raw)]);
    } catch {}
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_SESSION_COOKIE);
  res.cookies.delete(ADMIN_2FA_COOKIE);
  return res;
}
