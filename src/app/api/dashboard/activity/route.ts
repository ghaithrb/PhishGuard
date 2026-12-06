import { NextRequest, NextResponse } from "next/server";
import { authenticateApi } from "@/lib/security/authenticate";

export async function GET(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to view analysis activity." } }, { status: 401 });
  const days = Math.max(1, Math.min(90, Number(request.nextUrl.searchParams.get("days")) || 30));
  const from = new Date(Date.now() - days * 86400000).toISOString();
  const { data, error } = await auth.identity.supabase.from("email_analyses").select("id,verdict,risk_score,created_at,source").gte("created_at", from).order("created_at", { ascending: false }).limit(500);
  if (error) return NextResponse.json({ ok: false, error: { code: "ACTIVITY_UNAVAILABLE", message: "Activity is temporarily unavailable." } }, { status: 500 });
  return NextResponse.json({ ok: true, data: data || [] });
}

