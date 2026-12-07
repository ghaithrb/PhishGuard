import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { authenticateApi } from "@/lib/security/authenticate";

export async function GET(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to view threat indicators." } }, { status: 401 });
  const [urls, indicators, intelligence] = await Promise.all([
    auth.identity.supabase.from("urls").select("id,normalized_url,hostname,created_at,url_scan_results(result,created_at)").order("created_at", { ascending: false }).range(0, 99),
    auth.identity.supabase.from("email_indicators").select("id,value,created_at,analysis_id").eq("indicator_type", "url").order("created_at", { ascending: false }).range(0, 99),
    auth.identity.supabase.from("threat_intelligence").select("indicator_hash,provider,verdict,details,checked_at,expires_at").gt("expires_at", new Date().toISOString()).order("checked_at", { ascending: false }).range(0, 199),
  ]);
  if (urls.error || indicators.error || intelligence.error) return NextResponse.json({ ok: false, error: { code: "THREATS_UNAVAILABLE", message: "Threat intelligence is temporarily unavailable." } }, { status: 500 });
  const analysisIds = [...new Set((indicators.data || []).map((item) => item.analysis_id))];
  const { data: emailAnalyses, error: analysisError } = analysisIds.length
    ? await auth.identity.supabase.from("email_analyses").select("id,metadata").in("id", analysisIds)
    : { data: [], error: null };
  if (analysisError) return NextResponse.json({ ok: false, error: { code: "THREATS_UNAVAILABLE", message: "Threat intelligence is temporarily unavailable." } }, { status: 500 });
  const analysisMetadata = new Map((emailAnalyses || []).map((item) => [item.id, item.metadata as { provider_results?: Array<{ provider: string; verdict: string; attribution: string; detail: string }> }]));
  type ProviderResult = { provider: string; verdict: string; checked_at: string; attribution?: string; detail?: string };
  type ThreatIndicator = { id: string; value: string; created_at: string; providerResults: ProviderResult[] };
  const combined = new Map<string, ThreatIndicator>();
  const indicatorRows = [
    ...(urls.data || []).map((item) => {
      const scanResults = item.url_scan_results as Array<{ result: { providerResults?: Array<{ provider: string; verdict: string; attribution?: string; detail: string }> }; created_at: string }>;
      return { id: item.id, value: item.normalized_url, created_at: item.created_at, providerResults: scanResults.flatMap((scan) => scan.result?.providerResults || []).map((provider) => ({ provider: provider.provider, verdict: provider.verdict, attribution: provider.attribution || provider.provider, detail: provider.detail, checked_at: item.created_at })) };
    }),
    ...(indicators.data || []).map((item) => ({
      id: item.id, value: item.value, created_at: item.created_at,
      providerResults: (analysisMetadata.get(item.analysis_id)?.provider_results || []).map((provider) => ({ ...provider, checked_at: item.created_at })),
    })),
  ];
  for (const row of indicatorRows) {
    const hash = createHash("sha256").update(row.value).digest("hex");
    const cached: ThreatIndicator = combined.get(hash) || { ...row, providerResults: [] };
    if (new Date(row.created_at) > new Date(cached.created_at)) cached.created_at = row.created_at;
    const cachedResults = (intelligence.data || []).filter((item) => item.indicator_hash === hash).map((item) => ({ provider: item.provider, verdict: item.verdict, checked_at: item.checked_at, detail: (item.details as { detail?: string } | null)?.detail || "" }));
    for (const provider of [...row.providerResults, ...cachedResults]) if (!cached.providerResults.some((existing) => existing.provider === provider.provider)) cached.providerResults.push(provider);
    combined.set(hash, cached);
  }
  return NextResponse.json({ ok: true, data: [...combined.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 100) });
}

