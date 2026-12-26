import { Resend } from "resend";

const BRAND_GREEN = "#16a34a";
const BRAND_ORANGE = "#ea580c";
const SUPPORT_EMAIL = "support@tryprepress.xyz";

export interface EmailContextMeta {
  device: string;
  ip: string;
  location: string;
  localTime: string;
}

export function formatUserLocalTime(timeZone?: string | null): string {
  const tz = timeZone && timeZone.trim() ? timeZone.trim() : "UTC";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZoneName: "short",
    }).format(new Date());
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZoneName: "short",
    }).format(new Date());
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderMetadataCard(meta: EmailContextMeta, heading: string): string {
  const rows: [string, string][] = [
    ["Date & Time", meta.localTime],
    ["Device", meta.device],
    ["IP Address", meta.ip],
    ["Location", meta.location],
  ];

  const rowsHtml = rows
    .map(
      ([label, val], idx) => `
      <tr>
        <td style="padding:${idx === 0 ? "0" : "10px"} 0 0 0;width:110px;font-size:13px;color:#52685d;vertical-align:top;">${label}</td>
        <td style="padding:${idx === 0 ? "0" : "10px"} 10px 0 0;width:12px;font-size:13px;color:#94a3b8;vertical-align:top;">:</td>
        <td style="padding:${idx === 0 ? "0" : "10px"} 0 0 0;font-size:13px;font-weight:700;color:#1d352a;vertical-align:top;">${escapeHtml(val)}</td>
      </tr>`
    )
    .join("");

  return `
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f7faf5;border:1px solid #d6e4d3;border-radius:12px;">
    <tr>
      <td style="padding:20px 24px;">
        <div style="font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:${BRAND_GREEN};margin-bottom:14px;">${escapeHtml(heading)}</div>
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          ${rowsHtml}
        </table>
      </td>
    </tr>
  </table>`;
}

export function getPublicEmailLogoUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_URL || "https://tryprepress.xyz").trim().replace(/\/$/, "");
  const isPublicHttps =
    raw.startsWith("https://") &&
    !raw.includes("localhost") &&
    !raw.includes("127.0.0.1");
  const origin = isPublicHttps ? raw : "https://tryprepress.xyz";
  return `${origin}/assets/prepress-logo.png`;
}

function renderEmailBrandHeader(subtitle: string): string {
  const logoUrl = getPublicEmailLogoUrl();
  return `
  <tr>
    <td style="padding:28px 36px 20px 36px;border-bottom:1px solid #edf3eb;">
      <table role="presentation" cellpadding="0" cellspacing="0">
        <tr>
          <td style="vertical-align:middle;padding-right:12px;">
            <img src="${escapeHtml(logoUrl)}" width="38" height="38" alt="Prepress" style="display:block;width:38px;height:38px;border-radius:8px;border:0;outline:none;text-decoration:none;" />
          </td>
          <td style="vertical-align:middle;">
            <div style="font-size:21px;font-weight:800;color:#1d352a;letter-spacing:-0.02em;line-height:1.1;">Prepress</div>
            <div style="font-size:12px;color:#52685d;margin-top:2px;">${escapeHtml(subtitle)}</div>
          </td>
        </tr>
      </table>
    </td>
  </tr>`;
}

export function buildOtpEmailHtml(params: {
  name: string;
  otp: string;
  purpose: "signup" | "reset" | "login";
  meta: EmailContextMeta;
}): string {
  const title =
    params.purpose === "reset"
      ? "Reset your Prepress password"
      : params.purpose === "login"
        ? "Your Prepress sign-in code"
        : "Verify your Prepress email";

  const intro =
    params.purpose === "reset"
      ? "Enter this one-time verification code to reset your Prepress password."
      : "Use this one-time verification code to verify your email address and finish setting up your Prepress workspace.";

  const digitCells = params.otp
    .split("")
    .map(
      (d) =>
        `<td style="width:48px;height:60px;background-color:#ffffff;border:2px solid #d6e4d3;border-radius:12px;text-align:center;font-size:30px;font-weight:800;color:#1d352a;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">${escapeHtml(d)}</td>`
    )
    .join(`<td style="width:8px;"></td>`);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f8f2;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f8f2;">
    <tr>
      <td align="center" style="padding:36px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;background-color:#ffffff;border:1px solid #dce7d8;border-radius:18px;overflow:hidden;">
          ${renderEmailBrandHeader("Browser-Private Print Preflight")}
          <tr>
            <td style="padding:28px 36px 8px 36px;">
              <h1 style="margin:0 0 10px 0;font-size:24px;font-weight:800;color:#1d352a;">Hello ${escapeHtml(params.name.toUpperCase())},</h1>
              <p style="margin:0;font-size:15px;color:#3d5448;line-height:1.6;">${escapeHtml(intro)}</p>
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:26px 36px 10px 36px;">
              <div style="font-size:11px;font-weight:700;color:${BRAND_ORANGE};letter-spacing:1.8px;text-transform:uppercase;margin-bottom:14px;">Verification Code</div>
              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>${digitCells}</tr>
              </table>
              <p style="margin:14px 0 0 0;font-size:13px;color:#52685d;">This code expires in <strong style="color:${BRAND_ORANGE};">10 minutes</strong>.</p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 36px 22px 36px;">
              ${renderMetadataCard(params.meta, "Request Details")}
            </td>
          </tr>
          <tr>
            <td style="padding:0 36px 28px 36px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#fff5eb;border:1px solid #fdba74;border-radius:10px;">
                <tr>
                  <td style="padding:14px 18px;font-size:13px;color:#9a3412;line-height:1.5;">
                    <strong>Security notice:</strong> Never share this verification code with anyone. Prepress staff will never ask for your code.
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 36px 28px 36px;border-top:1px solid #edf3eb;font-size:12px;color:#64748b;line-height:1.6;">
              If you did not request this email, you can safely ignore it or contact <a href="mailto:${SUPPORT_EMAIL}" style="color:${BRAND_ORANGE};font-weight:600;text-decoration:none;">${SUPPORT_EMAIL}</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildLoginAlertEmailHtml(params: {
  name: string;
  method: string;
  meta: EmailContextMeta;
}): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://tryprepress.xyz";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>New Sign-In to Prepress</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f8f2;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f8f2;">
    <tr>
      <td align="center" style="padding:36px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;background-color:#ffffff;border:1px solid #dce7d8;border-radius:18px;overflow:hidden;">
          ${renderEmailBrandHeader("Account Security Alert")}
          <tr>
            <td style="padding:28px 36px 16px 36px;">
              <h1 style="margin:0 0 10px 0;font-size:23px;font-weight:800;color:#1d352a;">Signed in to your workspace</h1>
              <p style="margin:0;font-size:15px;color:#3d5448;line-height:1.6;">
                Hi ${escapeHtml(params.name.toUpperCase())}, your Prepress account was just accessed via <strong>${escapeHtml(params.method)}</strong>.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 36px 22px 36px;">
              ${renderMetadataCard(params.meta, "Session Details")}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding:4px 36px 28px 36px;">
              <a href="${escapeHtml(appUrl)}/profile" style="display:inline-block;padding:12px 28px;border-radius:999px;background-color:${BRAND_ORANGE};color:#ffffff;font-size:14px;font-weight:700;text-decoration:none;">Review Account Security</a>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 36px 28px 36px;border-top:1px solid #edf3eb;font-size:12px;color:#64748b;line-height:1.6;">
              If this sign-in was not you, change your password immediately and contact <a href="mailto:${SUPPORT_EMAIL}" style="color:${BRAND_ORANGE};font-weight:600;text-decoration:none;">${SUPPORT_EMAIL}</a>.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildSupportReplyEmailHtml(params: {
  name: string;
  ticketId: number;
  originalMessage: string;
  replyMessage: string;
  repliedBy: string;
}): string {
  const replyHtml = escapeHtml(params.replyMessage).replace(/\n/g, "<br />");
  const originalHtml = escapeHtml(params.originalMessage).replace(/\n/g, "<br />");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>Reply to your Prepress Support Request #${params.ticketId}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f8f2;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f4f8f2;">
    <tr>
      <td align="center" style="padding:36px 16px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;background-color:#ffffff;border:1px solid #dce7d8;border-radius:18px;overflow:hidden;">
          ${renderEmailBrandHeader(`Support Response · Ticket #${params.ticketId}`)}
          <tr>
            <td style="padding:26px 36px 16px 36px;">
              <h1 style="margin:0 0 12px 0;font-size:20px;font-weight:800;color:#1d352a;">Hi ${escapeHtml(params.name.toUpperCase())},</h1>
              <div style="font-size:15px;color:#1d352a;line-height:1.65;">${replyHtml}</div>
              <p style="margin:20px 0 0 0;font-size:13px;color:#52685d;">Best regards,<br /><strong style="color:#1d352a;">${escapeHtml(params.repliedBy)}</strong> · Prepress Support</p>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 36px 26px 36px;">
              <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f7faf5;border:1px solid #d6e4d3;border-radius:12px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;color:${BRAND_GREEN};margin-bottom:8px;">Your Original Message</div>
                    <div style="font-size:13px;color:#52685d;line-height:1.6;">${originalHtml}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 36px 24px 36px;border-top:1px solid #edf3eb;font-size:12px;color:#64748b;line-height:1.6;">
              You can reply directly to this email if you need any further assistance.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  from?: string;
  replyTo?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = params.from || process.env.RESEND_FROM_EMAIL?.trim() || "Prepress <noreply@tryprepress.xyz>";

  if (!apiKey) {
    return { ok: false, error: "RESEND_API_KEY is not configured." };
  }

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: params.to,
      subject: params.subject,
      html: params.html,
      replyTo: params.replyTo,
    });
    if (error) {
      return { ok: false, error: error.message || "Email delivery failed." };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Email delivery failed.",
    };
  }
}
