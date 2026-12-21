import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool } from "@/lib/server/db";
import { getCurrentAdmin } from "@/lib/server/auth";
import {
  buildSupportReplyEmailHtml,
  sendTransactionalEmail,
} from "@/lib/server/email";

const ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved"]);

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  await ensureSchema();
  const pool = getPool();

  const status = (req.nextUrl.searchParams.get("status") || "all").trim();
  const q = (req.nextUrl.searchParams.get("q") || "").trim();

  const conditions: string[] = [];
  const values: unknown[] = [];

  if (status !== "all" && ALLOWED_STATUSES.has(status)) {
    values.push(status);
    conditions.push(`s.status = $${values.length}`);
  }

  if (q) {
    values.push(`%${q}%`);
    const idx = values.length;
    conditions.push(`(
      s.name ILIKE $${idx}
      OR s.email ILIKE $${idx}
      OR s.message ILIKE $${idx}
      OR COALESCE(s.admin_reply, '') ILIKE $${idx}
      OR COALESCE(s.ipv4, '') ILIKE $${idx}
      OR COALESCE(s.ipv6, '') ILIKE $${idx}
      OR COALESCE(s.country, '') ILIKE $${idx}
      OR COALESCE(s.city, '') ILIKE $${idx}
      OR COALESCE(s.status, '') ILIKE $${idx}
      OR CAST(s.id AS TEXT) ILIKE $${idx}
    )`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  const [listRes, countRes] = await Promise.all([
    pool.query(
      `SELECT s.id, s.user_id, s.name, s.email, s.message, s.status,
              s.admin_reply, s.replied_by, s.replied_at,
              s.ipv4, s.ipv6, s.country, s.country_code, s.city, s.device_label,
              s.created_at, s.updated_at,
              u.plan_tier AS user_plan_tier
       FROM support_messages s
       LEFT JOIN users u ON u.id = s.user_id
       ${whereClause}
       ORDER BY s.created_at DESC
       LIMIT 200`,
      values
    ),
    pool.query<{
      total: string;
      open_count: string;
      in_progress_count: string;
      resolved_count: string;
    }>(`
      SELECT
        COUNT(*)::text AS total,
        COUNT(*) FILTER (WHERE status = 'open')::text AS open_count,
        COUNT(*) FILTER (WHERE status = 'in_progress')::text AS in_progress_count,
        COUNT(*) FILTER (WHERE status = 'resolved')::text AS resolved_count
      FROM support_messages
    `),
  ]);

  const c = countRes.rows[0];
  return NextResponse.json({
    messages: listRes.rows,
    counts: {
      total: Number(c?.total || 0),
      open: Number(c?.open_count || 0),
      in_progress: Number(c?.in_progress_count || 0),
      resolved: Number(c?.resolved_count || 0),
    },
  });
}

export async function PATCH(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  await ensureSchema();
  const pool = getPool();

  const body = (await req.json().catch(() => ({}))) as {
    id?: number;
    status?: string;
    action?: "status" | "reply";
    replyText?: string;
  };

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Valid message ID is required." }, { status: 400 });
  }

  if (body.action === "reply") {
    const replyText = (body.replyText || "").trim();
    if (replyText.length < 2 || replyText.length > 4000) {
      return NextResponse.json(
        { error: "Reply message must be between 2 and 4,000 characters." },
        { status: 400 }
      );
    }

    const found = await pool.query<{
      id: number;
      name: string;
      email: string;
      message: string;
    }>(`SELECT id, name, email, message FROM support_messages WHERE id = $1`, [id]);

    const row = found.rows[0];
    if (!row) {
      return NextResponse.json({ error: "Support message not found." }, { status: 404 });
    }

    const html = buildSupportReplyEmailHtml({
      name: row.name,
      ticketId: Number(row.id),
      originalMessage: row.message,
      replyMessage: replyText,
      repliedBy: admin.name,
    });

    const mail = await sendTransactionalEmail({
      from: "Prepress Support <support@tryprepress.xyz>",
      replyTo: "support@tryprepress.xyz",
      to: row.email,
      subject: `Re: Prepress Support Ticket #${row.id}`,
      html,
    });

    if (!mail.ok) {
      return NextResponse.json(
        { error: mail.error || "Failed to send reply email." },
        { status: 502 }
      );
    }

    const updated = await pool.query(
      `UPDATE support_messages
       SET admin_reply = $1,
           replied_by = $2,
           replied_at = now(),
           status = 'resolved',
           updated_at = now()
       WHERE id = $3
       RETURNING *`,
      [replyText, admin.name, id]
    );

    return NextResponse.json({ ok: true, message: updated.rows[0] });
  }

  const nextStatus = (body.status || "").trim();
  if (!ALLOWED_STATUSES.has(nextStatus)) {
    return NextResponse.json({ error: "Invalid status value." }, { status: 400 });
  }

  const updated = await pool.query(
    `UPDATE support_messages
     SET status = $1, updated_at = now()
     WHERE id = $2
     RETURNING *`,
    [nextStatus, id]
  );

  if (updated.rowCount === 0) {
    return NextResponse.json({ error: "Support message not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true, message: updated.rows[0] });
}

export async function DELETE(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Valid message ID is required." }, { status: 400 });
  }

  await ensureSchema();
  const pool = getPool();

  const res = await pool.query(`DELETE FROM support_messages WHERE id = $1`, [id]);
  if (res.rowCount === 0) {
    return NextResponse.json({ error: "Support message not found." }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
