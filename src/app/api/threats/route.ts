import { NextRequest, NextResponse } from "next/server";
import { authenticateApi } from "@/lib/security/authenticate";

export async function GET(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to view threat indicators." } }, { status: 401 });
  const { data, error } = await auth.identity.supabase.from("threat_intelligence").select("id,indicator_type,provider,verdict,details,checked_at,expires_at").order("checked_at", { ascending: false }).range(0, 99);
  if (error) return NextResponse.json({ ok: false, error: { code: "THREATS_UNAVAILABLE", message: "Threat intelligence is temporarily unavailable." } }, { status: 500 });
  return NextResponse.json({ ok: true, data: data || [] });
}

