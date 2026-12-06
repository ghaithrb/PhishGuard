"use client";

import { useState } from "react";
import type { AnalysisResult } from "@/lib/analysis/types";
import { AnalysisResultView } from "@/components/analysis-result";

export function UrlScanner() {
  const [url, setUrl] = useState("");
  const [share, setShare] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ analysis: AnalysisResult; saved: boolean; analysisId?: string | null; saveNotice?: string } | null>(null);
  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setResult(null);
    try {
      const response = await fetch("/api/analyze/url", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url, shareWithProviders: share }) });
      const data = await response.json();
      if (!response.ok || !data.analysis) throw new Error(data.error?.message || "URL analysis failed.");
      setResult(data);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "URL analysis failed."); }
    finally { setBusy(false); }
  }
  return <div className="scanner-layout">
    <form className="scanner-card" onSubmit={submit}>
      <label>URL to inspect <input type="url" required maxLength={2048} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://example.com/path" autoComplete="off" /></label>
      <p className="scanner-note">PhishGuard parses and inspects the URL as text. The destination is never fetched or opened by our server.</p>
      <fieldset className="consent-options"><legend>Threat intelligence</legend><label><input type="checkbox" checked={share} onChange={(event) => setShare(event.target.checked)} /> Share this URL with configured threat intelligence providers <small>Provider policy and rate limits apply. The URL may contain private tokens or identifiers, so review it before opting in.</small></label></fieldset>
      {error && <p className="form-message form-error" role="alert">{error}</p>}
      <button className="button button-primary scanner-submit" disabled={busy}>{busy ? "Checking…" : "Inspect URL"}</button>
    </form>
    {result && <AnalysisResultView result={result.analysis} saved={result.saved} analysisId={result.analysisId} saveNotice={result.saveNotice} />}
  </div>;
}

