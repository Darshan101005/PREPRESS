import { NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";

export async function POST() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json({ error: "Database is not connected." }, { status: 503 });
  }
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  if (!user.hasPassword) {
    return NextResponse.json(
      { error: "Set a password first before disconnecting Google so you do not lose access." },
      { status: 400 }
    );
  }

  await ensureSchema();
  const pool = getPool();
  await pool.query(`DELETE FROM user_identities WHERE user_id = $1 AND provider = 'google'`, [
    user.id,
  ]);
  return NextResponse.json({ ok: true });
}
