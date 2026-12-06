import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateApi } from "@/lib/security/authenticate";

const idSchema = z.string().uuid();

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to view analysis." } }, { status: 401 });
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Analysis was not found." } }, { status: 404 });
  const { data, error } = await auth.identity.supabase.from("email_analyses").select("*,analysis_findings(*),urls(*,url_scan_results(*)),ml_predictions(*)").eq("id", id).maybeSingle();
  if (error || !data) return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Analysis was not found." } }, { status: 404 });
  return NextResponse.json({ ok: true, data });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!auth.identity || !("user" in auth.identity)) return NextResponse.json({ ok: false, error: { code: "UNAUTHENTICATED", message: "Sign in to delete analysis." } }, { status: 401 });
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Analysis was not found." } }, { status: 404 });
  await auth.identity.supabase.from("audit_logs").insert({ user_id: auth.identity.user.id, action: "analysis.delete_requested", resource_type: "email_analysis", resource_id: id });
  const { data, error } = await auth.identity.supabase.from("email_analyses").delete().eq("id", id).select("id");
  if (error) return NextResponse.json({ ok: false, error: { code: "DELETE_FAILED", message: "Analysis could not be deleted." } }, { status: 500 });
  if (!data?.length) return NextResponse.json({ ok: false, error: { code: "NOT_FOUND", message: "Analysis was not found." } }, { status: 404 });
  return NextResponse.json({ ok: true, deleted: true });
}

