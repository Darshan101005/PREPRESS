import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { getPublicEmailLogoUrl } from "@/lib/server/email";

const FORWARD_TO_EMAIL = "support.prepress@gmail.com";

function sanitizeInboundHtml(raw: string): string {
  return raw
    .replace(/<(script|iframe|object|embed|style|link|meta|base|form)[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|iframe|object|embed|style|link|meta|base|form)[^>]*\/?>/gi, "")
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, '$1="#"');
}

interface ResendReceivedWebhookPayload {
  type?: string;
  created_at?: string;
  data?: {
    email_id?: string;
    from?: string;
    to?: string[];
    subject?: string;
    created_at?: string;
  };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  return (match ? match[1] : raw).trim();
}

function verifyResendWebhookSignature(
  rawBody: string,
  req: NextRequest,
  secret: string
): boolean {
  const svixId = req.headers.get("svix-id");
  const svixTimestamp = req.headers.get("svix-timestamp");
  const svixSignature = req.headers.get("svix-signature");

  if (!svixId || !svixTimestamp || !svixSignature) return false;

  const tsNum = Number(svixTimestamp);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) {
    return false;
  }

  const secretRaw = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  const keyBytes = Buffer.from(secretRaw, "base64");
  const signedPayload = `${svixId}.${svixTimestamp}.${rawBody}`;
  const expected = crypto.createHmac("sha256", keyBytes).update(signedPayload).digest();

  const signatures = svixSignature.split(" ");
  for (const part of signatures) {
    const [version, b64Sig] = part.split(",");
    if (version !== "v1" || !b64Sig) continue;
    const provided = Buffer.from(b64Sig, "base64");
    if (provided.length === expected.length && crypto.timingSafeEqual(provided, expected)) {
      return true;
    }
  }
  return false;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "Resend API key is not configured." }, { status: 503 });
  }

  const rawBody = await req.text();
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "Webhook signing secret is not configured." },
      { status: 503 }
    );
  }

  if (!verifyResendWebhookSignature(rawBody, req, webhookSecret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  const svixId = req.headers.get("svix-id")?.trim();
  if (svixId && isDatabaseConfigured()) {
    try {
      await ensureSchema();
      const pool = getPool();
      const dup = await pool.query(
        `INSERT INTO webhook_events (webhook_id, event_type)
         VALUES ($1, 'resend.email.received')
         ON CONFLICT (webhook_id) DO NOTHING
         RETURNING webhook_id`,
        [`resend:${svixId}`]
      );
      if (dup.rows.length === 0) {
        return NextResponse.json({ ok: true, duplicate: true });
      }
    } catch {}
  }

  let payload: ResendReceivedWebhookPayload | null = null;
  try {
    payload = JSON.parse(rawBody) as ResendReceivedWebhookPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!payload || payload.type !== "email.received" || !payload.data) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const { email_id: emailId, from = "Unknown sender", to = [], subject = "(No subject)" } =
    payload.data;

  const senderAddr = extractEmailAddress(from).toLowerCase();
  if (senderAddr === "noreply@tryprepress.xyz" || senderAddr === FORWARD_TO_EMAIL.toLowerCase()) {
    return NextResponse.json({ ok: true, skippedLoop: true });
  }

  let bodyHtml = "";
  let bodyText = "";

  if (emailId) {
    try {
      const detailRes = await fetch(
        `https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`,
        {
          headers: { Authorization: `Bearer ${apiKey}` },
          signal: AbortSignal.timeout(5000),
        }
      );
      if (detailRes.ok) {
        const detail = (await detailRes.json()) as { html?: string; text?: string };
        bodyHtml = detail.html || "";
        bodyText = detail.text || "";
      }
    } catch {}
  }

  const safeContent = bodyText
    ? `<pre style="white-space:pre-wrap;font-family:inherit;font-size:14px;color:#1d352a;margin:0;">${escapeHtml(bodyText)}</pre>`
    : bodyHtml
      ? sanitizeInboundHtml(bodyHtml)
      : `<p style="font-size:14px;color:#52685d;margin:0;">Open this message in Resend Inboxes to view the full body and attachments.</p>`;

  const inboxUrl = "https://resend.com/inboxes/support@tryprepress.xyz";
  const logoUrl = getPublicEmailLogoUrl();
  const forwardedHtml = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background-color:#f7faf5;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:#1d352a;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #dce7d8;border-radius:16px;overflow:hidden;">
    <div style="padding:18px 24px;background:#f7faf5;border-bottom:1px solid #dce7d8;font-size:12px;color:#52685d;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:8px;">
        <tr>
          <td style="vertical-align:middle;padding-right:10px;">
            <img src="${escapeHtml(logoUrl)}" width="28" height="28" alt="Prepress" style="display:block;width:28px;height:28px;border:0;" />
          </td>
          <td style="vertical-align:middle;font-weight:800;color:#1d352a;font-size:14px;">Prepress · Forwarded Support Email</td>
        </tr>
      </table>
      <div><strong>From:</strong> ${escapeHtml(from)}</div>
      <div><strong>To:</strong> ${escapeHtml(to.join(", ") || "support@tryprepress.xyz")}</div>
      <div><strong>Subject:</strong> ${escapeHtml(subject)}</div>
    </div>
    <div style="padding:24px;font-size:14px;line-height:1.6;">
      ${safeContent}
    </div>
    <div style="padding:16px 24px;background:#fff5eb;border-top:1px solid #fdba74;font-size:12px;color:#9a3412;">
      Reply directly in Gmail to respond from ${escapeHtml(FORWARD_TO_EMAIL)}, or
      <a href="${inboxUrl}" style="color:#ea580c;font-weight:700;text-decoration:underline;">reply as support@tryprepress.xyz inside Resend</a>.
    </div>
  </div>
</body>
</html>`;

  const resend = new Resend(apiKey);
  const replyToEmail = extractEmailAddress(from);
  const { error } = await resend.emails.send({
    from: "Prepress Support <noreply@tryprepress.xyz>",
    to: FORWARD_TO_EMAIL,
    ...(replyToEmail.includes("@") ? { replyTo: replyToEmail } : {}),
    subject: `[Prepress Support] ${subject}`,
    html: forwardedHtml,
  });

  if (error) {
    return NextResponse.json({ error: error.message || "Forwarding failed." }, { status: 502 });
  }

  return NextResponse.json({ ok: true, forwardedTo: FORWARD_TO_EMAIL });
}
