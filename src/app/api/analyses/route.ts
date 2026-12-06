import { NextRequest, NextResponse } from "next/server";
import { authenticateApi } from "@/lib/security/authenticate";

export async function GET(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to view analysis history." } }, { status: 401 });
  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Math.min(10000, Number(params.get("page")) || 1));
  const pageSize = Math.max(1, Math.min(50, Number(params.get("pageSize")) || 20));
  let query = auth.identity.supabase.from("email_analyses").select("id,source,subject,sender,verdict,risk_score,coverage_percent,summary,created_at", { count: "exact" });
  const verdict = params.get("verdict");
  if (["SAFE", "SUSPICIOUS", "PHISHING"].includes(verdict || "")) query = query.eq("verdict", verdict!);
  const from = params.get("from");
  const to = params.get("to");
  if (from && !Number.isNaN(Date.parse(from))) query = query.gte("created_at", from);
  if (to && !Number.isNaN(Date.parse(to))) query = query.lte("created_at", to);
  const search = (params.get("q") || "").trim().slice(0, 80).replace(/[^\p{L}\p{N}@.+\- ]/gu, "");
  if (search) query = query.or(`subject.ilike.%${search}%,sender.ilike.%${search}%`);
  const sort = params.get("sort");
  query = query.order(sort === "risk" ? "risk_score" : "created_at", { ascending: params.get("direction") === "asc" }).range((page - 1) * pageSize, page * pageSize - 1);
  const { data, error, count } = await query;
  if (error) return NextResponse.json({ ok: false, error: { code: "HISTORY_UNAVAILABLE", message: "Analysis history is temporarily unavailable." } }, { status: 500 });
  return NextResponse.json({ ok: true, data: data || [], page, pageSize, total: count || 0 });
}

