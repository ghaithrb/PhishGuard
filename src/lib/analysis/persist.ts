import type { AnalysisResult, AnalysisInput, Finding } from "@/lib/analysis/types";
import type { User } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function saveEmailAnalysis(user: User, source: "text" | "eml", input: AnalysisInput, result: AnalysisResult) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { id: null, saved: false };
  const { data, error } = await admin.from("email_analyses").insert({
    user_id: user.id, source, subject: input.subject || "", sender: input.sender || "",
    verdict: result.verdict, risk_score: result.riskScore, coverage_percent: result.coveragePercent,
    summary: result.summary, model_version: result.ml.modelVersion,
    metadata: { score_is_probability: false, categories: result.categories, recommendations: result.recommendations, provider_results: (result.providerResults || []).map(({ provider, verdict, attribution, detail }) => ({ provider, verdict, attribution, detail })) },
  }).select("id").single();
  if (error || !data) return { id: null, saved: false };
  const findings = result.findings.map((finding: Finding) => ({
    analysis_id: data.id, user_id: user.id, category: finding.category, severity: finding.severity,
    title: finding.title, description: finding.description,
    evidence: finding.category === "content" ? `Rule ${finding.id} matched; the message excerpt is not stored.` : finding.evidence,
    recommendation: finding.recommendation, score: finding.risk,
  }));
  if (findings.length) {
    const { error: findingsError } = await admin.from("analysis_findings").insert(findings);
    if (findingsError) { await admin.from("email_analyses").delete().eq("id", data.id); return { id: null, saved: false }; }
  }
  const indicators = result.urls.flatMap((url) => url.normalized ? [{
    analysis_id: data.id, user_id: user.id, indicator_type: "url", value: url.normalized, metadata: { hostname: url.hostname },
  }] : []);
  if (input.sender) indicators.push({ analysis_id: data.id, user_id: user.id, indicator_type: "email", value: input.sender.slice(0, 320), metadata: { hostname: null } });
  if (indicators.length) {
    const { error: indicatorsError } = await admin.from("email_indicators").insert(indicators);
    if (indicatorsError) { await admin.from("email_analyses").delete().eq("id", data.id); return { id: null, saved: false }; }
  }
  if (result.ml.available && result.ml.label && result.ml.confidence !== null && result.ml.modelVersion) {
    const { error: mlError } = await admin.from("ml_predictions").insert({ analysis_id: data.id, user_id: user.id, label: result.ml.label, confidence: result.ml.confidence, model_version: result.ml.modelVersion });
    if (mlError) { await admin.from("email_analyses").delete().eq("id", data.id); return { id: null, saved: false }; }
  }
  const { error: auditError } = await admin.from("audit_logs").insert({ user_id: user.id, action: "analysis.created", resource_type: "email_analysis", resource_id: data.id });
  if (auditError) { await admin.from("email_analyses").delete().eq("id", data.id); return { id: null, saved: false }; }
  return { id: data.id as string, saved: true };
}

