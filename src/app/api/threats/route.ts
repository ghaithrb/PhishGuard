import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { authenticateApi } from "@/lib/security/authenticate";

export async function GET(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to view threat indicators." } }, { status: 401 });
  const [urls, indicators, intelligence] = await Promise.all([
    auth.identity.supabase.from("urls").select("id,normalized_url,hostname,created_at").order("created_at", { ascending: false }).range(0, 99),
    auth.identity.supabase.from("email_indicators").select("id,value,created_at,metadata").eq("indicator_type", "url").order("created_at", { ascending: false }).range(0, 99),
    auth.identity.supabase.from("threat_intelligence").select("indicator_hash,provider,verdict,details,checked_at,expires_at").order("checked_at", { ascending: false }).range(0, 199),
  ]);
  if (urls.error || indicators.error || intelligence.error) return NextResponse.json({ ok: false, error: { code: "THREATS_UNAVAILABLE", message: "Threat intelligence is temporarily unavailable." } }, { status: 500 });
  const combined = new Map<string, { id: string; value: string; created_at: string; providerResults: Array<{ provider: string; verdict: string; checked_at: string }> }>();
  for (const row of [...(urls.data || []).map((item) => ({ id: item.id, value: item.normalized_url, created_at: item.created_at })), ...(indicators.data || []).map((item) => ({ id: item.id, value: item.value, created_at: item.created_at }))]) {
    const hash = createHash("sha256").update(row.value).digest("hex");
    const cached = combined.get(hash) || { ...row, providerResults: [] };
    if (new Date(row.created_at) > new Date(cached.created_at)) cached.created_at = row.created_at;
    cached.providerResults = (intelligence.data || []).filter((item) => item.indicator_hash === hash).map((item) => ({ provider: item.provider, verdict: item.verdict, checked_at: item.checked_at, detail: (item.details as { detail?: string } | null)?.detail || "" }));
    combined.set(hash, cached);
  }
  return NextResponse.json({ ok: true, data: [...combined.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100) });
}

