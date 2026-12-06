import type { AnalysisResult } from "@/lib/analysis/types";
import type { User } from "@supabase/supabase-js";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function saveUrlAnalysis(user: User, url: string, hostname: string, result: AnalysisResult) {
  const admin = createSupabaseAdminClient();
  if (!admin) return { id: null, saved: false };
  const { data: analysis, error } = await admin.from("email_analyses").insert({
    user_id: user.id, source: "url", subject: hostname, sender: "", verdict: result.verdict,
    risk_score: result.riskScore, coverage_percent: result.coveragePercent, summary: result.summary,
    model_version: result.ml.modelVersion, metadata: { score_is_probability: false, recommendations: result.recommendations },
  }).select("id").single();
  if (error || !analysis) return { id: null, saved: false };
  const { data: urlRow, error: urlError } = await admin.from("urls").insert({ user_id: user.id, analysis_id: analysis.id, normalized_url: url, hostname }).select("id").single();
  if (urlError || !urlRow) { await admin.from("email_analyses").delete().eq("id", analysis.id); return { id: null, saved: false }; }
  const { error: scanError } = await admin.from("url_scan_results").insert({ user_id: user.id, url_id: urlRow.id, verdict: result.verdict, risk_score: result.riskScore, result: { findings: result.findings, coveragePercent: result.coveragePercent, providerResults: (result.providerResults || []).map(({ provider, verdict, attribution, detail }) => ({ provider, verdict, attribution, detail })) } });
  if (scanError) { await admin.from("email_analyses").delete().eq("id", analysis.id); return { id: null, saved: false }; }
  if (result.findings.length) {
    const { error: findingsError } = await admin.from("analysis_findings").insert(result.findings.map((finding) => ({
    analysis_id: analysis.id, user_id: user.id, category: finding.category, severity: finding.severity,
    title: finding.title, description: finding.description, evidence: finding.evidence,
    recommendation: finding.recommendation, score: finding.risk,
    })));
    if (findingsError) { await admin.from("email_analyses").delete().eq("id", analysis.id); return { id: null, saved: false }; }
  }
  const { error: auditError } = await admin.from("audit_logs").insert({ user_id: user.id, action: "url_scan.created", resource_type: "email_analysis", resource_id: analysis.id });
  if (auditError) { await admin.from("email_analyses").delete().eq("id", analysis.id); return { id: null, saved: false }; }
  return { id: analysis.id as string, saved: true };
}

