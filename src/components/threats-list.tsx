"use client";

import { useEffect, useState } from "react";

interface ThreatRow { id: string; value: string; created_at: string; providerResults: Array<{ provider: string; verdict: string; checked_at: string; detail: string }> }

export function ThreatsList() {
  const [data, setData] = useState<ThreatRow[]>([]);
  const [message, setMessage] = useState("Loading indicators…");
  useEffect(() => {
    let active = true;
    fetch("/api/threats", { cache: "no-store" }).then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "Threat indicators could not be loaded.");
      if (!active) return;
      setData(result.data); setMessage(result.data.length ? "" : "No saved URL indicators. Enable reputation checks while scanning to see provider results here.");
    }).catch((error: unknown) => { if (active) setMessage(error instanceof Error ? error.message : "Threat indicators could not be loaded."); });
    return () => { active = false; };
  }, []);
  return <section className="history-panel">{message && <p className="quiet-empty" role="status">{message}</p>}{data.length > 0 && <div className="table-scroll"><table className="history-table"><thead><tr><th>Indicator</th><th>Reputation providers</th><th>Added</th></tr></thead><tbody>{data.map((row) => <tr key={row.id}><td><code>{row.value}</code></td><td>{row.providerResults.length ? <div className="threat-provider-list">{row.providerResults.map((provider) => <span className={`verdict-chip ${provider.verdict === "malicious" ? "phishing" : provider.verdict}`} key={provider.provider}>{provider.provider}: {provider.verdict}{provider.detail ? ` · ${provider.detail}` : ""}</span>)}</div> : <span>Not checked</span>}</td><td>{new Date(row.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>}</section>;
}

