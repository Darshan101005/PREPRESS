import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";
import { normalizePlanTier } from "@/lib/plans";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const { id } = await params;
  await ensureSchema();
  const pool = getPool();

  const userRes = await pool.query(
    `SELECT id, email, name, email_verified, plan_tier, billing_cycle,
            monthly_runs_used, monthly_cycle_start, green_coins, bonus_runs,
            timezone, banned, ban_reason, totp_enabled, last_seen_at, created_at
     FROM users WHERE id = $1 LIMIT 1`,
    [id]
  );

  if (userRes.rows.length === 0) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }

  const [identitiesRes, lastActivityRes, recentActivityRes, ledgerRes] = await Promise.all([
    pool.query(
      `SELECT provider, provider_email, linked_at FROM user_identities WHERE user_id = $1`,
      [id]
    ),
    pool.query(
      `SELECT ipv4, ipv6, continent, country, country_code, region, city, latitude, longitude,
              postal, flag_emoji, isp, org, timezone_id, is_vpn, vpn_service, is_proxy, is_tor,
              is_datacenter, is_mobile, user_agent, device_label, event_type, tool_slug, created_at
       FROM activity_log
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 1`,
      [id]
    ),
    pool.query(
      `SELECT id, event_type, tool_slug, file_kind, page_count, ipv4, country, city, flag_emoji,
              device_label, is_vpn, path, created_at
       FROM activity_log
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 40`,
      [id]
    ),
    pool.query(
      `SELECT id, delta, balance_after, reason, tool_slug, description, created_at
       FROM coin_ledger
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 40`,
      [id]
    ),
  ]);

  return NextResponse.json({
    customer: userRes.rows[0],
    identities: identitiesRes.rows,
    lastActivity: lastActivityRes.rows[0] || null,
    recentActivity: recentActivityRes.rows,
    coinLedger: ledgerRes.rows,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    action?: "block" | "unblock" | "update";
    banReason?: string;
    name?: string;
    planTier?: string;
    greenCoins?: number;
    bonusRuns?: number;
  };

  await ensureSchema();
  const pool = getPool();

  if (body.action === "block") {
    await pool.query(
      `UPDATE users SET banned = true, ban_reason = $1, updated_at = now() WHERE id = $2`,
      [body.banReason?.trim() || "Blocked by administrator", id]
    );
    await pool.query(`DELETE FROM user_sessions WHERE user_id = $1`, [id]);
    return NextResponse.json({ ok: true, banned: true });
  }

  if (body.action === "unblock") {
    await pool.query(
      `UPDATE users SET banned = false, ban_reason = NULL, updated_at = now() WHERE id = $1`,
      [id]
    );
    return NextResponse.json({ ok: true, banned: false });
  }

  const current = await pool.query(`SELECT name, plan_tier, green_coins, bonus_runs FROM users WHERE id = $1`, [
    id,
  ]);
  if (current.rows.length === 0) {
    return NextResponse.json({ error: "Customer not found." }, { status: 404 });
  }
  const c = current.rows[0];
  const nextName = body.name ? body.name.trim().slice(0, 80) : c.name;
  const nextPlan = body.planTier ? normalizePlanTier(body.planTier) : c.plan_tier;
  const nextCoins =
    typeof body.greenCoins === "number" && Number.isFinite(body.greenCoins)
      ? Math.max(0, Math.round(body.greenCoins))
      : Number(c.green_coins);
  const nextBonus =
    typeof body.bonusRuns === "number" && Number.isFinite(body.bonusRuns)
      ? Math.max(0, Math.round(body.bonusRuns))
      : Number(c.bonus_runs);

  await pool.query(
    `UPDATE users
     SET name = $1, plan_tier = $2, green_coins = $3, bonus_runs = $4, updated_at = now()
     WHERE id = $5`,
    [nextName, nextPlan, nextCoins, nextBonus, id]
  );

  if (nextCoins !== Number(c.green_coins)) {
    const delta = nextCoins - Number(c.green_coins);
    await pool.query(
      `INSERT INTO coin_ledger (user_id, delta, balance_after, reason, tool_slug, description)
       VALUES ($1, $2, $3, 'admin_adjustment', 'admin', $4)`,
      [id, delta, nextCoins, `Balance updated by ${admin.email}`]
    );
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const { id } = await params;
  await ensureSchema();
  const pool = getPool();
  await pool.query(`DELETE FROM users WHERE id = $1`, [id]);
  return NextResponse.json({ ok: true });
}
