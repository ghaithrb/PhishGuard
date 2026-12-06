import Link from "next/link";
import type { AnalysisResult } from "@/lib/analysis/types";

export function AnalysisResultView({ result, saved, analysisId, saveNotice }: { result: AnalysisResult; saved: boolean; analysisId?: string | null; saveNotice?: string }) {
  const tone = result.verdict.toLowerCase();
  return (
    <section className="result-panel" aria-live="polite" aria-labelledby="result-title">
      <div className="result-header">
        <span className={`result-verdict ${tone}`}>{result.verdict}</span>
        <div><p className="section-kicker">EXPLAINABLE RISK ASSESSMENT</p><h2 id="result-title">Risk score <strong>{result.riskScore}<small>/100</small></strong></h2></div>
        <div className="coverage-meter"><span>Evidence coverage</span><b>{result.coveragePercent}%</b><div><i style={{ width: `${result.coveragePercent}%` }} /></div></div>
      </div>
      <p className="result-summary">{result.summary}</p>
      <p className="result-disclaimer">Risk score is an engineering score, not a probability. A clean result cannot guarantee a message or URL is safe.</p>
      <div className="result-checks">
        {result.categories.map((signal) => <div className="result-check" key={signal.category}><span className={signal.available ? "check-available" : "check-missing"} aria-hidden="true">{signal.available ? "✓" : "—"}</span><div><b>{signal.category === "ml" ? "Machine learning" : signal.category.charAt(0).toUpperCase() + signal.category.slice(1)}</b><small>{signal.note}</small></div></div>)}
      </div>
      <div className="result-section"><h3>Detection findings <span>{result.findings.length}</span></h3>
        {result.findings.length ? <ul className="finding-list">{result.findings.map((finding) => <li key={finding.id} className={`finding-item severity-${finding.severity}`}><div className="finding-title-row"><b>{finding.title}</b><span>{finding.severity}</span></div><p>{finding.description}</p>{finding.evidence && <blockquote>Evidence: {finding.evidence}</blockquote>}<small>Recommended action: {finding.recommendation}</small></li>)}</ul> : <p className="quiet-empty">No suspicious indicators were found in the checks that ran.</p>}
      </div>
      {result.urls.length > 0 && <div className="result-section"><h3>URLs inspected <span>{result.urls.length}</span></h3><ul className="indicator-list">{result.urls.map((url) => <li key={url.normalized || url.original}><code>{url.hostname || "Invalid URL"}</code><span>{url.findings.length ? `${url.findings.length} heuristic signal(s)` : "No URL pattern signal"}</span></li>)}</ul></div>}
      <div className="result-section"><h3>Recommended next steps</h3><ul className="recommendations">{result.recommendations.map((recommendation) => <li key={recommendation}>{recommendation}</li>)}</ul></div>
      {result.ml.available && <div className="result-section"><h3>Machine learning result</h3><p className="result-summary">Model label: {result.ml.label}. Raw model confidence: {Math.round((result.ml.confidence || 0) * 100)}% (not a calibrated probability). Version: {result.ml.modelVersion || "unknown"}.</p></div>}
      {result.providerResults && result.providerResults.length > 0 && <div className="result-section"><h3>Threat intelligence providers</h3><ul className="indicator-list">{result.providerResults.map((provider) => <li key={provider.provider}><b>{provider.attribution}</b><span className={`provider-state ${provider.verdict}`}>{provider.verdict}: {provider.detail}</span></li>)}</ul></div>}
      <div className="result-footer"><span>{saved ? "Saved to your analysis history." : saveNotice || "This result is not saved to an account."}</span><time dateTime={result.createdAt}>{result.createdAt}</time>{saved && analysisId && <Link href={`/dashboard/reports/${analysisId}`}>View report</Link>}</div>
    </section>
  );
}

