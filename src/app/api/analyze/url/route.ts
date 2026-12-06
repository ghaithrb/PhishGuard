import { NextRequest, NextResponse } from "next/server";
import { authenticateApi } from "@/lib/security/authenticate";
import { jsonError } from "@/lib/security/http";
import { urlSchema } from "@/lib/validations/analysis";
import { inspectUrl } from "@/lib/analysis/url";
import type { AnalysisResult } from "@/lib/analysis/types";
import { checkUrlReputation } from "@/lib/threat-intelligence/providers";
import { saveUrlAnalysis } from "@/lib/analysis/persist-url";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { readJsonBody } from "@/lib/security/body";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  const body = await readJsonBody(request, 5_000);
  if (!body.ok) return jsonError(body.message, body.status, body.code);
  const parsed = urlSchema.safeParse(body.value);
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message || "Invalid URL input.", 400, "INVALID_INPUT");
  const inspection = inspectUrl(parsed.data.url);
  if (!inspection.normalized || !inspection.hostname) return jsonError("Enter a valid absolute HTTP or HTTPS URL.", 400, "INVALID_URL");
  const identity = auth.identity && "user" in auth.identity ? auth.identity : null;
  let reputation = [] as Awaited<ReturnType<typeof checkUrlReputation>>;
  if (parsed.data.shareWithProviders && inspection.isPublicHttpUrl) {
    reputation = await checkUrlReputation(inspection.normalized, identity?.supabase || null, identity?.user || null);
  }
  const malicious = reputation.filter((item) => item.verdict === "malicious");
  const findings = [...inspection.findings];
  if (malicious.length) findings.push({ id: "provider-reputation-hit", category: "reputation", severity: "critical", title: "Threat intelligence match", description: `${malicious.length} provider(s) returned a malicious match.`, evidence: malicious.map((item) => `${item.attribution}: ${item.detail}`).join("; "), recommendation: "Do not visit this URL. Report it through your organization’s security process.", risk: Math.min(100, 75 + 10 * (malicious.length - 1)) });
  const heuristicScore = Math.min(65, findings.filter((finding) => finding.category === "url").reduce((sum, finding) => sum + finding.risk, 0));
  const reputationScore = malicious.length ? Math.min(100, 75 + 10 * (malicious.length - 1)) : 0;
  const riskScore = Math.min(100, Math.max(heuristicScore, reputationScore));
  let verdict: AnalysisResult["verdict"] = riskScore >= 70 ? "PHISHING" : riskScore >= 30 ? "SUSPICIOUS" : "SAFE";
  if (!parsed.data.shareWithProviders && riskScore < 30) verdict = "SUSPICIOUS";
  const respondingProviders = reputation.filter((item) => item.verdict === "clean" || item.verdict === "malicious").length;
  const coveragePercent = parsed.data.shareWithProviders ? Math.round(30 + (70 * respondingProviders / 3)) : 30;
  if (verdict === "SAFE" && coveragePercent < 35) verdict = "SUSPICIOUS";
  const result: AnalysisResult = {
    verdict, riskScore, coveragePercent, scoreIsProbability: false,
    summary: verdict === "SAFE" ? "No provider or heuristic threat signal was found. This does not guarantee the URL is safe." : verdict === "PHISHING" ? "Strong risk signals were found. Do not visit this URL." : "Available checks are limited or produced suspicious signals; confirm the destination before opening it.",
    findings, categories: [{ category: "url", available: true, risk: riskScore, note: "URL inspected without opening it" }, { category: "reputation", available: reputation.length > 0, risk: malicious.length ? 100 : 0, note: reputation.length ? "Provider results available" : "No external reputation check performed" }],
    urls: [inspection], ml: { available: false, label: null, confidence: null, modelVersion: null }, providerResults: reputation,
    recommendations: findings.map((finding) => finding.recommendation).filter((value, index, values) => values.indexOf(value) === index), createdAt: new Date().toISOString(),
  };
  if (!result.recommendations.length) result.recommendations.push("No reputation evidence is available. Confirm the destination through a trusted source before opening it.");
  let saved = false;
  let analysisId: string | null = null;
  if (identity && isSupabaseConfigured()) {
    const stored = await saveUrlAnalysis(identity.user, inspection.normalized, inspection.hostname, result);
    saved = stored.saved; analysisId = stored.id;
  }
  return NextResponse.json({ ok: true, analysis: result, saved, analysisId, providerResults: reputation, openedDestination: false });
}

