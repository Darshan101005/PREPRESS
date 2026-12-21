import { NextRequest, NextResponse } from "next/server";
import { ensureSchema, getPool, isDatabaseConfigured } from "@/lib/server/db";
import { getCurrentUser } from "@/lib/server/auth";
import { validateLegitimateEmail } from "@/lib/server/email-validator";
import { lookupGeoIp, parseDeviceLabel, recordActivityEvent } from "@/lib/server/ip-intel";

export async function POST(req: NextRequest) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Support service is temporarily unavailable. Please try again shortly." },
      { status: 503 }
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    email?: string;
    message?: string;
  };

  const name = (body.name || "").trim();
  const message = (body.message || "").trim();

  if (name.length < 2 || name.length > 120) {
    return NextResponse.json(
      { error: "Please enter your name (between 2 and 120 characters)." },
      { status: 400 }
    );
  }

  const emailCheck = await validateLegitimateEmail(body.email || "");
  if (!emailCheck.ok) {
    return NextResponse.json(
      { error: emailCheck.error || "Please enter a valid email address." },
      { status: 400 }
    );
  }

  if (message.length < 10 || message.length > 4000) {
    return NextResponse.json(
      { error: "Please enter a message between 10 and 4,000 characters." },
      { status: 400 }
    );
  }

  try {
    await ensureSchema();
    const pool = getPool();
    const user = await getCurrentUser();
    const geo = await lookupGeoIp(req);
    const ua = req.headers.get("user-agent") || "";
    const dev = parseDeviceLabel(ua);

    const ipForLimit = geo.ipv4 || geo.ipv6 || null;
    const recentCount = await pool.query<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt
       FROM support_messages
       WHERE created_at >= now() - interval '1 hour'
         AND (lower(email) = lower($1) OR ($2::text IS NOT NULL AND (ipv4 = $2 OR ipv6 = $2)))`,
      [emailCheck.email, ipForLimit]
    );

    if (Number(recentCount.rows[0]?.cnt || 0) >= 5) {
      return NextResponse.json(
        { error: "Too many messages sent recently. Please wait a little before submitting again." },
        { status: 429 }
      );
    }

    const inserted = await pool.query<{ id: number; created_at: string }>(
      `INSERT INTO support_messages (
         user_id, name, email, message, status,
         ipv4, ipv6, country, country_code, city, device_label, user_agent
       ) VALUES ($1,$2,$3,$4,'open',$5,$6,$7,$8,$9,$10,$11)
       RETURNING id, created_at`,
      [
        user?.id || null,
        name,
        emailCheck.email,
        message,
        geo.ipv4,
        geo.ipv6,
        geo.country,
        geo.countryCode,
        geo.city,
        dev.label,
        ua.slice(0, 400),
      ]
    );

    const ticketId = Number(inserted.rows[0].id);

    await recordActivityEvent({
      req,
      userId: user?.id || null,
      email: emailCheck.email,
      eventType: "contact_message",
      path: "/contact",
    });

    return NextResponse.json({
      ok: true,
      ticketId,
      createdAt: inserted.rows[0].created_at,
    });
  } catch (err) {
    console.error("Contact submission error:", err);
    return NextResponse.json(
      { error: "Could not submit your message right now. Please try again." },
      { status: 500 }
    );
  }
}
