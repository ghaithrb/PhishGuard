import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Analysis report" };
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) notFound();
  const { id } = await params;
  const { data } = await (await createSupabaseServerClient()).from("email_analyses").select("*,analysis_findings(*),urls(*),ml_predictions(*)").eq("id", id).maybeSingle();
  if (!data) notFound();
  const recommendations = (data.metadata as { recommendations?: string[] } | null)?.recommendations || [];
  return <article className="feature-page report-detail"><div className="report-toolbar"><Link href="/dashboard/reports">← All reports</Link><div><a className="button button-secondary" href={`/api/reports/${id}`}>Download JSON</a><a className="button button-primary" href={`/api/reports/${id}?format=pdf`}>Export PDF</a></div></div><div className="report-cover"><span className={`result-verdict ${data.verdict.toLowerCase()}`}>{data.verdict}</span><div><p className="section-kicker">PHISHGUARD ANALYSIS REPORT</p><h1>{data.subject || "URL inspection"}</h1><p>{data.source.toUpperCase()} · {new Date(data.created_at).toLocaleString()}</p></div><div className="report-score"><b>{data.risk_score}</b><span>/100</span><small>Risk score</small></div></div><section className="report-section"><h2>Risk summary</h2><p>{data.summary}</p><p className="result-disclaimer">This engineering score is not a probability. Coverage: {data.coverage_percent}%.</p></section><section className="report-section"><h2>Findings</h2>{data.analysis_findings?.length ? <ul className="finding-list">{data.analysis_findings.map((finding: { id: string; severity: string; title: string; description: string; evidence: string; recommendation: string }) => <li key={finding.id} className={`finding-item severity-${finding.severity}`}><b>{finding.title}</b><p>{finding.description}</p><blockquote>{finding.evidence}</blockquote><small>{finding.recommendation}</small></li>)}</ul> : <p>No suspicious indicators were found by the recorded checks.</p>}</section><section className="report-section"><h2>Recommendations</h2><ul className="recommendations">{(recommendations.length ? recommendations : ["Confirm unexpected messages through a trusted contact channel."]).map((recommendation: string) => <li key={recommendation}>{recommendation}</li>)}</ul></section></article>;
}

