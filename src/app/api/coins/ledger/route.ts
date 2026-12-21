import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";
import { getDeviceCookieFromRequest, getServerQuotaStatus } from "@/lib/server/quota";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as {
    deviceHash?: string;
    deviceSignal?: string;
    timezone?: string;
  };

  const cookieDid = getDeviceCookieFromRequest(req);
  const status = await getServerQuotaStatus({
    req,
    deviceHash: body.deviceHash || null,
    deviceSignal: body.deviceSignal || null,
    cookieDid,
    timezone: body.timezone || null,
  });

  if (!isDatabaseConfigured()) {
    return NextResponse.json({ status, entries: [], totals: { earned: 0, spent: 0 } });
  }

  await ensureSchema();
  const pool = getPool();
  const user = await getCurrentUser();

  const res = user
    ? await pool.query(
        `SELECT id, delta, balance_after, reason, tool_slug, description, created_at
         FROM coin_ledger
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 100`,
        [user.id]
      )
    : body.deviceHash
      ? await pool.query(
          `SELECT id, delta, balance_after, reason, tool_slug, description, created_at
           FROM coin_ledger
           WHERE user_id IS NULL AND device_hash = $1
           ORDER BY created_at DESC
           LIMIT 100`,
          [body.deviceHash]
        )
      : { rows: [] };

  let earned = 0;
  let spent = 0;
  for (const row of res.rows) {
    const d = Number(row.delta || 0);
    if (d > 0) earned += d;
    else spent += Math.abs(d);
  }

  return NextResponse.json({
    status,
    entries: res.rows,
    totals: { earned, spent },
  });
}
