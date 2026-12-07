"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface AnalysisRow { id: string; source: string; subject: string; sender: string; verdict: string; risk_score: number; coverage_percent: number; created_at: string; summary: string }

export function HistoryList() {
  const [rows, setRows] = useState<AnalysisRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [verdict, setVerdict] = useState("");
  const [sort, setSort] = useState("created");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(true);
  const requestRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    const params = new URLSearchParams({ page: String(page), pageSize: "20", q: search, sort: sort === "risk" ? "risk" : "created", direction: sort === "risk" ? "desc" : "desc" });
    if (verdict) params.set("verdict", verdict);
    if (from) params.set("from", from);
    if (to) params.set("to", `${to}T23:59:59.999Z`);
    try {
      const response = await fetch(`/api/analyses?${params}`, { cache: "no-store", signal: controller.signal });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || "History is unavailable.");
      setRows(result.data); setTotal(result.total); setMessage("");
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) { setRows([]); setTotal(0); setMessage(error instanceof Error ? error.message : "History is unavailable."); }
    } finally { if (requestRef.current === controller) setBusy(false); }
  }, [page, search, sort, verdict, from, to]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, search ? 250 : 0);
    return () => { window.clearTimeout(timer); requestRef.current?.abort(); };
  }, [load, search]);

  async function remove(id: string) {
    if (!window.confirm("Delete this analysis and its associated findings?")) return;
    const response = await fetch(`/api/analyses/${id}`, { method: "DELETE" });
    if (response.ok) { setMessage("Analysis deleted."); await load(); }
    else { const data = await response.json(); setMessage(data.error?.message || "Analysis could not be deleted."); }
  }

  return <div className="history-panel">
    <div className="history-filters"><label>Search subject or sender <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} maxLength={80} placeholder="Search your scans" /></label><label>Verdict <select value={verdict} onChange={(event) => { setVerdict(event.target.value); setPage(1); }}><option value="">All verdicts</option><option>SAFE</option><option>SUSPICIOUS</option><option>PHISHING</option></select></label><label>From date <input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} /></label><label>To date <input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} /></label><label>Sort by <select value={sort} onChange={(event) => setSort(event.target.value)}><option value="created">Most recent</option><option value="risk">Highest risk</option></select></label></div>
    {message && <p className="form-message" role="status">{message}</p>}
    {busy && <p className="quiet-empty" role="status">Loading your history…</p>}
    {!busy && !rows.length && <div className="history-empty"><b>No saved analyses found.</b><p>Scans are saved when you are signed in to a configured Supabase workspace.</p><Link href="/dashboard/scan">Analyze an email</Link></div>}
    {!!rows.length && <div className="table-scroll"><table className="history-table"><thead><tr><th scope="col">Analysis</th><th scope="col">Verdict</th><th scope="col">Risk</th><th scope="col">Coverage</th><th scope="col">Created</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><Link className="history-primary" href={`/dashboard/reports/${row.id}`}>{row.subject || row.sender || "URL scan"}</Link><small>{row.source.toUpperCase()} · {row.sender || "No sender"}</small></td><td><span className={`verdict-chip ${row.verdict.toLowerCase()}`}>{row.verdict}</span></td><td>{row.risk_score}/100</td><td>{row.coverage_percent}%</td><td>{new Date(row.created_at).toLocaleString()}</td><td><button className="table-action danger-action" onClick={() => void remove(row.id)} aria-label={`Delete analysis ${row.subject || row.id}`}>Delete</button></td></tr>)}</tbody></table></div>}
    <div className="pagination-row"><span>{total} saved analysis{total === 1 ? "" : "es"}</span><div><button className="button button-secondary" disabled={page <= 1 || busy} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / 20))}</span><button className="button button-secondary" disabled={page >= Math.ceil(total / 20) || busy} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
  </div>;
}

