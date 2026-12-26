import { NextRequest, NextResponse } from "next/server";
import { getCurrentAdmin } from "@/lib/server/auth";
import { DodoEnv, getDodoEnvDiagnostics, listDodoProducts } from "@/lib/server/dodo";

export async function GET(req: NextRequest) {
  const admin = await getCurrentAdmin();
  if (!admin) return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });

  const diagnostics = getDodoEnvDiagnostics();
  const testConnection = req.nextUrl.searchParams.get("testConnection") === "1";
  const envParam: DodoEnv =
    req.nextUrl.searchParams.get("env") === "live_mode" ? "live_mode" : "test_mode";

  if (!testConnection) {
    return NextResponse.json({ ok: true, diagnostics });
  }

  const prodRes = await listDodoProducts(envParam);
  return NextResponse.json({
    ok: prodRes.ok,
    diagnostics,
    env: envParam,
    products: prodRes.products,
    error: prodRes.error || null,
  });
}
