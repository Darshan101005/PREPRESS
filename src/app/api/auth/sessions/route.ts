import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import {
  getCurrentSessionTokenHash,
  getCurrentUser,
  USER_SESSION_COOKIE,
} from "@/lib/server/auth";

export async function DELETE(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not connected yet." }, { status: 503 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }

  await ensureSchema();
  const pool = getPool();

  const scope = req.nextUrl.searchParams.get("scope");
  const id = req.nextUrl.searchParams.get("id");
  const currentHash = await getCurrentSessionTokenHash();

  if (scope === "all") {
    await pool.query(`DELETE FROM user_sessions WHERE user_id = $1`, [user.id]);
    const res = NextResponse.json({ ok: true, signedOutAll: true });
    res.cookies.delete(USER_SESSION_COOKIE);
    return res;
  }

  if (scope === "others") {
    if (currentHash) {
      await pool.query(
        `DELETE FROM user_sessions WHERE user_id = $1 AND token_hash <> $2`,
        [user.id, currentHash]
      );
    }
    return NextResponse.json({ ok: true, revokedOthers: true });
  }

  if (id) {
    const del = await pool.query(
      `DELETE FROM user_sessions WHERE id = $1 AND user_id = $2 RETURNING token_hash`,
      [id, user.id]
    );
    if (del.rowCount === 0) {
      return NextResponse.json({ error: "Session not found." }, { status: 404 });
    }
    const isCurrent = Boolean(currentHash && del.rows[0]?.token_hash === currentHash);
    const res = NextResponse.json({ ok: true, signedOutCurrent: isCurrent });
    if (isCurrent) {
      res.cookies.delete(USER_SESSION_COOKIE);
    }
    return res;
  }

  return NextResponse.json({ error: "Specify a session id or scope." }, { status: 400 });
}
