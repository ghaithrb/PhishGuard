import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateApi } from "@/lib/security/authenticate";
import { makeReportPdf } from "@/lib/reports/pdf";

const idSchema = z.string().uuid();

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to download analysis reports." } }, { status: 401 });
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Report not found." } }, { status: 404 });
  const { data, error } = await auth.identity.supabase.from("email_analyses").select("*,analysis_findings(*),urls(*,url_scan_results(*)),ml_predictions(*)").eq("id", id).maybeSingle();
  if (error || !data) return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Report not found." } }, { status: 404 });
  const safe = {
    id: data.id, createdAt: data.created_at, source: data.source, subject: data.subject,
    sender: data.sender, verdict: data.verdict, riskScore: data.risk_score,
    coveragePercent: data.coverage_percent, scoreIsProbability: false,
    summary: data.summary, findings: data.analysis_findings, urls: data.urls,
    mlPredictions: data.ml_predictions, metadata: data.metadata,
    recommendations: (data.metadata as { recommendations?: string[] } | null)?.recommendations || [],
  };
  if (request.nextUrl.searchParams.get("format") === "pdf") {
    const lines = [
      "PHISHGUARD ANALYSIS REPORT", `Analysis: ${safe.id}`, `Created: ${safe.createdAt}`,
      `Source: ${safe.source}`, `Subject or URL: ${safe.subject || "Not provided"}`,
      `Sender: ${safe.sender || "Not provided"}`, `Verdict: ${safe.verdict}`,
      `Risk score: ${safe.riskScore}/100`, `Evidence coverage: ${safe.coveragePercent}%`,
      "Risk score is an engineering score, not a calibrated probability.", "",
      "SUMMARY", safe.summary, "", "FINDINGS",
      ...(safe.findings?.length ? safe.findings.flatMap((finding: { title: string; severity: string; description: string; evidence: string; recommendation: string }) => [`[${finding.severity}] ${finding.title}`, finding.description, `Evidence: ${finding.evidence || "No direct evidence recorded"}`, `Action: ${finding.recommendation}`, ""]) : ["No suspicious indicators were found by the recorded checks."]),
      "RECOMMENDATIONS", ...(safe.recommendations.length ? safe.recommendations.map((item) => `- ${item}`) : ["Confirm unexpected messages via a trusted contact channel."]),
    ];
    return new NextResponse(makeReportPdf(lines), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="phishguard-report-${id}.pdf"`, "cache-control": "private, no-store" } });
  }
  return NextResponse.json({ ok: true, data: safe }, { headers: { "cache-control": "private, no-store" } });
}

