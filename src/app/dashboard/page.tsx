import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowRight, Clock3, FileSearch, Globe, MailPlus, ShieldAlert, ShieldCheck } from "lucide-react";
import { createSupabaseServerClient, getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { DashboardCharts } from "@/components/dashboard-charts";

export const metadata: Metadata = { title: "Security overview" };

export default async function DashboardPage() {
  const user = await getCurrentUser();
  const configured = isSupabaseConfigured();
  let stats = { total: 0, phishing: 0, suspicious: 0, safe: 0, urls: 0 };
  let recent: Array<{ id: string; source: string; subject: string; sender: string; verdict: string; risk_score: number; created_at: string }> = [];
  let activity: Array<{ date: string; safe: number; suspicious: number; phishing: number }> = [];
  let databaseError = false;
  if (configured && user) {
    const supabase = await createSupabaseServerClient();
    const queries = await Promise.all([
      supabase.from("email_analyses").select("id", { count: "exact", head: true }).in("source", ["text", "eml"]),
      supabase.from("email_analyses").select("id", { count: "exact", head: true }).in("source", ["text", "eml"]).eq("verdict", "PHISHING"),
      supabase.from("email_analyses").select("id", { count: "exact", head: true }).in("source", ["text", "eml"]).eq("verdict", "SUSPICIOUS"),
      supabase.from("email_analyses").select("id", { count: "exact", head: true }).in("source", ["text", "eml"]).eq("verdict", "SAFE"),
      supabase.from("urls").select("id", { count: "exact", head: true }),
      supabase.from("email_analyses").select("id,source,subject,sender,verdict,risk_score,created_at").order("created_at", { ascending: false }).limit(8),
      supabase.rpc("get_analysis_activity", { p_days: 30 }),
    ]);
    databaseError = queries.some((query) => query.error);
    stats = { total: queries[0].count || 0, phishing: queries[1].count || 0, suspicious: queries[2].count || 0, safe: queries[3].count || 0, urls: queries[4].count || 0 };
    recent = queries[5].data || [];
    activity = (queries[6].data || []).map((row: { day: string; safe: number; suspicious: number; phishing: number }) => ({ date: row.day, safe: row.safe, suspicious: row.suspicious, phishing: row.phishing }));
  }

  const cards = [
    { title: "Emails analyzed", value: stats.total, icon: FileSearch, tone: "blue" },
    { title: "Phishing detected", value: stats.phishing, icon: ShieldAlert, tone: "red" },
    { title: "Needs review", value: stats.suspicious, icon: Clock3, tone: "amber" },
    { title: "URLs inspected", value: stats.urls, icon: Globe, tone: "violet" },
  ];
  return <div className="dashboard-page">
    {!configured && <div className="preview-banner"><span className="preview-banner-icon"><ShieldCheck size={16} /></span><p><b>Local analysis mode</b><span>Supabase is not configured. Scans can run, but this workspace cannot save history or authenticate users.</span></p><Link className="preview-banner-tag" href="/login">AUTH SETUP</Link></div>}
    {databaseError && <div className="form-message form-error" role="status">Saved data could not be loaded. Confirm the Supabase migration is applied and try refreshing.</div>}
    <div className="dashboard-heading"><div><div className="page-eyebrow">PERSONAL WORKSPACE <span className="eyebrow-separator">/</span> OVERVIEW</div><h1>Security <span className="title-keyword">overview.</span></h1><p>{user ? `Welcome back${user.email ? `, ${user.email}` : ""}.` : "Analyze a message to start building your security context."}</p></div><Link className="button button-primary" href="/dashboard/scan" aria-label="Start a new email analysis"><MailPlus size={16} /> New analysis</Link></div>
    <section className="overview-grid" aria-label="Analysis summary">{cards.map(({ title, value, icon: Icon, tone }) => <article className="summary-card" key={title}><div className="summary-card-header"><span>{title}</span><span className={`summary-icon ${tone}`}><Icon size={16} /></span></div><div className="summary-value">{configured && !databaseError ? value.toLocaleString() : "—"}</div><p>{configured ? "From your saved analysis history" : "Shown after database setup"}</p></article>)}</section>
    <section className="dashboard-main-grid"><article className="panel activity-panel"><div className="panel-heading"><div><h2>Analysis activity</h2><p>Saved email and URL scans over the last 30 days</p></div><span className="panel-status">{configured ? "Last 30 days" : "Not connected"}</span></div><DashboardCharts mode="activity" activity={activity} /></article><article className="panel distribution-panel"><div className="panel-heading"><div><h2>Email threat distribution</h2><p>Saved email results by verdict</p></div></div><DashboardCharts mode="distribution" distribution={[stats.safe, stats.suspicious, stats.phishing]} /></article></section>
    <section className="dashboard-bottom-grid"><article className="panel recent-panel"><div className="panel-heading"><div><h2>Recent analyses</h2><p>Your latest email and URL inspections</p></div><Link className="inline-link" href="/dashboard/history">View history <ArrowRight size={14} /></Link></div>{recent.length ? <div className="recent-table-wrap"><table className="recent-table"><thead><tr><th scope="col">Item</th><th scope="col">Verdict</th><th scope="col">Risk</th><th scope="col">Date</th></tr></thead><tbody>{recent.map((item) => <tr key={item.id}><td><Link href={`/dashboard/reports/${item.id}`}><b>{item.subject || item.sender || "URL scan"}</b><small>{item.source.toUpperCase()}</small></Link></td><td><span className={`verdict-chip ${item.verdict.toLowerCase()}`}>{item.verdict}</span></td><td>{item.risk_score}/100</td><td>{new Date(item.created_at).toLocaleDateString()}</td></tr>)}</tbody></table></div> : <div className="recent-empty"><div className="recent-empty-icon"><FileSearch size={19} /></div><div><b>{configured ? "No saved analyses yet" : "Ready for a local scan"}</b><p>{configured ? "Run an email or URL scan to populate this list." : "Connect Supabase to save scans, or analyze an email without an account."}</p><Link href="/dashboard/scan">Open email scanner <ArrowRight size={14} /></Link></div></div>}</article><article className="panel setup-panel"><div className="panel-heading"><div><h2>Quick actions</h2><p>Choose an inspection workflow</p></div><Activity size={17} /></div><div className="quick-actions"><Link href="/dashboard/scan"><FileSearch size={18} /><span><b>Scan an email</b><small>Paste text or upload an EML file</small></span><ArrowRight size={15} /></Link><Link href="/dashboard/url-scan"><Globe size={18} /><span><b>Inspect a URL</b><small>Review a link without opening it</small></span><ArrowRight size={15} /></Link><Link href="/dashboard/history"><Clock3 size={18} /><span><b>Review history</b><small>Search and filter saved results</small></span><ArrowRight size={15} /></Link></div></article></section>
    <div className="dashboard-footnote"><ShieldCheck size={14} /><span>Risk scores are heuristic engineering scores, not calibrated probabilities. Missing evidence is shown separately.</span></div>
  </div>;
}

