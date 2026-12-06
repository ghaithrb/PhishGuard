import { NextRequest, NextResponse } from "next/server";
import { authenticateApi } from "@/lib/security/authenticate";
import { jsonError } from "@/lib/security/http";
import { analyzeWithOptions } from "@/lib/analysis/service";
import { saveEmailAnalysis } from "@/lib/analysis/persist";
import { emailTextSchema } from "@/lib/validations/analysis";
import { isServerPersistenceConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { parseRawHeaders } from "@/lib/email-parser/eml";
import { readJsonBody } from "@/lib/security/body";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return jsonError("Content-Type must be application/json.", 415, "UNSUPPORTED_MEDIA_TYPE");
  const body = await readJsonBody(request, 240_000);
  if (!body.ok) return jsonError(body.message, body.status, body.code);
  const parsed = emailTextSchema.safeParse(body.value);
  if (!parsed.success) return NextResponse.json({ ok: false, error: { code: "INVALID_INPUT", message: parsed.error.issues[0]?.message || "Invalid email input." } }, { status: 400 });
  const { shareUrlsWithProviders, allowMlProcessing, rawHeaders, ...inputFields } = parsed.data;
  const input = { ...inputFields, headers: parseRawHeaders(rawHeaders) };
  const identity = auth.identity && "user" in auth.identity ? auth.identity : null;
  let analysis;
  try {
    analysis = await analyzeWithOptions(input, {
      shareUrlsWithProviders, allowMlProcessing,
      supabase: identity?.supabase || null, user: identity?.user || null,
    });
  } catch { return jsonError("Analysis service is temporarily unavailable.", 503, "ANALYSIS_UNAVAILABLE"); }
  let saved = false;
  let analysisId: string | null = null;
  if (identity && isSupabaseConfigured()) {
    try { const result = await saveEmailAnalysis(identity.user, "text", input, analysis); saved = result.saved; analysisId = result.id; }
    catch { saved = false; analysisId = null; }
  }
  const saveNotice = saved ? "Saved to your analysis history." : identity
    ? isServerPersistenceConfigured() ? "Analysis completed, but the server could not save it. Check database setup." : "Analysis completed in memory. Server-side database writes are not configured, so it was not saved."
    : "Analysis completed in memory. Sign in to a configured workspace to save results.";
  return NextResponse.json({ ok: true, analysis, saved, analysisId, saveNotice, storedMessageContent: false });
}

