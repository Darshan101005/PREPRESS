import { NextResponse } from "next/server";
import { revokeCurrentUserSession, USER_SESSION_COOKIE } from "@/lib/server/auth";

export async function POST() {
  await revokeCurrentUserSession();
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(USER_SESSION_COOKIE);
  return res;
}
