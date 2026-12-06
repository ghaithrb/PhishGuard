import type { AnalysisResult, AnalysisInput, Finding } from "@/lib/analysis/types";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export async function saveEmailAnalysis(supabase: SupabaseClient, user: User, source: "text" | "eml", input: AnalysisInput, result: AnalysisResult) {
  const { data, error } = await supabase.from("email_analyses").insert({
    user_id: user.id, source, subject: input.subject || "", sender: input.sender || "",
    verdict: result.verdict, risk_score: result.riskScore, coverage_percent: result.coveragePercent,
    summary: result.summary, model_version: result.ml.modelVersion,
    metadata: { score_is_probability: false, categories: result.categories, recommendations: result.recommendations },
  }).select("id").single();
  if (error || !data) return { id: null, saved: false };
  const findings = result.findings.map((finding: Finding) => ({
    analysis_id: data.id, user_id: user.id, category: finding.category, severity: finding.severity,
    title: finding.title, description: finding.description, evidence: finding.evidence,
    recommendation: finding.recommendation, score: finding.risk,
  }));
  if (findings.length) await supabase.from("analysis_findings").insert(findings);
  const indicators = result.urls.flatMap((url) => url.normalized ? [{
    analysis_id: data.id, user_id: user.id, indicator_type: "url", value: url.normalized, metadata: { hostname: url.hostname },
  }] : []);
  if (input.sender) indicators.push({ analysis_id: data.id, user_id: user.id, indicator_type: "email", value: input.sender.slice(0, 320), metadata: {} });
  if (indicators.length) await supabase.from("email_indicators").insert(indicators);
  await supabase.from("audit_logs").insert({ user_id: user.id, action: "analysis.created", resource_type: "email_analysis", resource_id: data.id });
  return { id: data.id as string, saved: true };
}

