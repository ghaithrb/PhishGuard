import { NextRequest, NextResponse } from "next/server";
import { authenticateApi } from "@/lib/security/authenticate";

export async function GET(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to view dashboard statistics." } }, { status: 401 });
  const db = auth.identity.supabase;
  const from = new Date(Date.now() - 30 * 86400000).toISOString();
  const counts = await Promise.all([
    db.from("email_analyses").select("id", { count: "exact", head: true }),
    db.from("email_analyses").select("id", { count: "exact", head: true }).eq("verdict", "PHISHING"),
    db.from("email_analyses").select("id", { count: "exact", head: true }).eq("verdict", "SUSPICIOUS"),
    db.from("email_analyses").select("id", { count: "exact", head: true }).eq("verdict", "SAFE"),
    db.from("urls").select("id", { count: "exact", head: true }),
    db.from("email_analyses").select("id,verdict,risk_score,created_at").gte("created_at", from).order("created_at", { ascending: true }).limit(500),
    db.from("email_analyses").select("id,source,subject,sender,verdict,risk_score,created_at").order("created_at", { ascending: false }).limit(8),
  ]);
  if (counts.some((item) => item.error)) return NextResponse.json({ ok: false, error: { code: "STATS_UNAVAILABLE", message: "Dashboard data is temporarily unavailable." } }, { status: 500 });
  const activity = counts[5].data || [];
  const daily = new Map<string, { date: string; safe: number; suspicious: number; phishing: number }>();
  for (let offset = 29; offset >= 0; offset--) {
    const date = new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
    daily.set(date, { date, safe: 0, suspicious: 0, phishing: 0 });
  }
  for (const row of activity) {
    const item = daily.get(row.created_at.slice(0, 10));
    if (item) item[row.verdict.toLowerCase() as "safe" | "suspicious" | "phishing"] += 1;
  }
  return NextResponse.json({ ok: true, data: {
    total: counts[0].count || 0, phishing: counts[1].count || 0, suspicious: counts[2].count || 0,
    safe: counts[3].count || 0, urls: counts[4].count || 0, activity: [...daily.values()], recent: counts[6].data || [],
    activitySampled: (activity.length || 0) >= 500,
  } });
}

