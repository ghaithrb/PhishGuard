import type { Metadata } from "next";
import Link from "next/link";
import { createSupabaseServerClient, getCurrentUser } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = { title: "Reports" };
export default async function ReportsPage() {
  const user = await getCurrentUser();
  let items: Array<{ id: string; source: string; subject: string; verdict: string; risk_score: number; created_at: string }> = [];
  let error = false;
  if (user && isSupabaseConfigured()) {
    const { data, error: queryError } = await (await createSupabaseServerClient()).from("email_analyses").select("id,source,subject,verdict,risk_score,created_at").order("created_at", { ascending: false }).limit(50);
    items = data || []; error = Boolean(queryError);
  }
  return <div className="feature-page"><div className="feature-heading"><div className="page-eyebrow">WORKSPACE / REPORTS</div><h1>Analysis reports.</h1><p>Download a PDF summary or JSON record for any saved analysis.</p></div>{error && <p className="form-message form-error" role="status">Reports are temporarily unavailable. Check the database migration.</p>}{items.length ? <div className="reports-grid">{items.map((item) => <article className="report-card" key={item.id}><span className={`verdict-chip ${item.verdict.toLowerCase()}`}>{item.verdict}</span><h2>{item.subject || "URL inspection"}</h2><p>{item.source.toUpperCase()} · Risk {item.risk_score}/100</p><small>{new Date(item.created_at).toLocaleString()}</small><div><Link className="button button-secondary" href={`/dashboard/reports/${item.id}`}>View report</Link><a className="button button-primary" href={`/api/reports/${item.id}?format=pdf`}>Download PDF</a></div></article>)}</div> : <div className="history-empty"><b>No reports available yet.</b><p>Reports are created from saved analysis history.</p><Link href="/dashboard/scan">Analyze an email</Link></div>}</div>;
}

