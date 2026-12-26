import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseExpiryIso(raw: unknown): string | null | "invalid" {
  const s = String(raw || "").trim();
  if (!s) return null;
  const isoCandidate = s.includes("T") ? s : `${s}T23:59:59.000Z`;
  const d = new Date(isoCandidate);
  if (Number.isNaN(d.getTime())) return "invalid";
  return d.toISOString();
}

function intOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 1 ? n : null;
}

export async function GET() {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  await ensureSchema();
  const pool = getPool();
  const res = await pool.query(`SELECT * FROM promo_codes ORDER BY created_at DESC LIMIT 200`);
  return NextResponse.json({ promoCodes: res.rows });
}

export async function POST(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const code = String(body.code || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");

  if (code.length < 3 || code.length > 40) {
    return NextResponse.json(
      { error: "Promo code must be 3–40 characters (letters, numbers, - or _)." },
      { status: 400 }
    );
  }

  const discountType = body.discount_type === "fixed" ? "fixed" : "percent";
  const percentValue = Math.max(0, Math.min(100, Number(body.percent_value) || 0));
  const fixedInr = Math.max(0, Number(body.fixed_amount_inr) || 0);
  const fixedUsd = Math.max(0, Number(body.fixed_amount_usd) || 0);

  if (discountType === "percent" && percentValue <= 0) {
    return NextResponse.json({ error: "Percentage discount must be greater than 0%." }, { status: 400 });
  }
  if (discountType === "fixed" && fixedInr <= 0 && fixedUsd <= 0) {
    return NextResponse.json(
      { error: "Enter a fixed discount amount in INR and/or USD." },
      { status: 400 }
    );
  }

  const applicablePlans =
    body.applicable_plans === "pro" || body.applicable_plans === "business"
      ? body.applicable_plans
      : "all";
  const applicableCycles =
    body.applicable_cycles === "monthly" || body.applicable_cycles === "yearly"
      ? body.applicable_cycles
      : "all";

  const expiresAt = parseExpiryIso(body.expires_at);
  if (expiresAt === "invalid") {
    return NextResponse.json({ error: "Invalid expiry date." }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();

  try {
    const res = await pool.query(
      `INSERT INTO promo_codes (
        code, description, discount_type, percent_value,
        max_discount_inr, max_discount_usd,
        fixed_amount_inr, fixed_amount_usd,
        min_order_inr, min_order_usd,
        applicable_plans, applicable_cycles,
        usage_limit, per_user_limit, expires_at, is_active
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16
      ) RETURNING *`,
      [
        code,
        String(body.description || "").trim().slice(0, 220) || null,
        discountType,
        percentValue,
        numOrNull(body.max_discount_inr),
        numOrNull(body.max_discount_usd),
        fixedInr,
        fixedUsd,
        Math.max(0, Number(body.min_order_inr) || 0),
        Math.max(0, Number(body.min_order_usd) || 0),
        applicablePlans,
        applicableCycles,
        intOrNull(body.usage_limit),
        intOrNull(body.per_user_limit),
        expiresAt,
        body.is_active !== false,
      ]
    );
    return NextResponse.json({ ok: true, promoCode: res.rows[0] });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json({ error: `Promo code "${code}" already exists.` }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not create promo code." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Valid promo code ID is required." }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();

  if (Object.keys(body).length === 2 && typeof body.is_active === "boolean") {
    const res = await pool.query(
      `UPDATE promo_codes SET is_active = $2, updated_at = now() WHERE id = $1 RETURNING *`,
      [id, body.is_active]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Promo code not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, promoCode: res.rows[0] });
  }

  const code = String(body.code || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, "");
  if (code.length < 3 || code.length > 40) {
    return NextResponse.json(
      { error: "Promo code must be 3–40 characters (letters, numbers, - or _)." },
      { status: 400 }
    );
  }

  const discountType = body.discount_type === "fixed" ? "fixed" : "percent";
  const percentValue = Math.max(0, Math.min(100, Number(body.percent_value) || 0));
  const fixedInr = Math.max(0, Number(body.fixed_amount_inr) || 0);
  const fixedUsd = Math.max(0, Number(body.fixed_amount_usd) || 0);
  const applicablePlans =
    body.applicable_plans === "pro" || body.applicable_plans === "business"
      ? body.applicable_plans
      : "all";
  const applicableCycles =
    body.applicable_cycles === "monthly" || body.applicable_cycles === "yearly"
      ? body.applicable_cycles
      : "all";
  const expiresAt = parseExpiryIso(body.expires_at);
  if (expiresAt === "invalid") {
    return NextResponse.json({ error: "Invalid expiry date." }, { status: 400 });
  }

  try {
    const res = await pool.query(
      `UPDATE promo_codes
       SET code = $2,
           description = $3,
           discount_type = $4,
           percent_value = $5,
           max_discount_inr = $6,
           max_discount_usd = $7,
           fixed_amount_inr = $8,
           fixed_amount_usd = $9,
           min_order_inr = $10,
           min_order_usd = $11,
           applicable_plans = $12,
           applicable_cycles = $13,
           usage_limit = $14,
           per_user_limit = $15,
           expires_at = $16,
           is_active = $17,
           updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [
        id,
        code,
        String(body.description || "").trim().slice(0, 220) || null,
        discountType,
        percentValue,
        numOrNull(body.max_discount_inr),
        numOrNull(body.max_discount_usd),
        fixedInr,
        fixedUsd,
        Math.max(0, Number(body.min_order_inr) || 0),
        Math.max(0, Number(body.min_order_usd) || 0),
        applicablePlans,
        applicableCycles,
        intOrNull(body.usage_limit),
        intOrNull(body.per_user_limit),
        expiresAt,
        body.is_active !== false,
      ]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: "Promo code not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true, promoCode: res.rows[0] });
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json({ error: `Promo code "${code}" already exists.` }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not update promo code." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Valid promo code ID is required." }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();
  await pool.query(`DELETE FROM promo_codes WHERE id = $1`, [id]);
  return NextResponse.json({ ok: true });
}
