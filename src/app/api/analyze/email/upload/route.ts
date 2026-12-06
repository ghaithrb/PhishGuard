import { NextRequest, NextResponse } from "next/server";
import { authenticateApi } from "@/lib/security/authenticate";
import { jsonError } from "@/lib/security/http";
import { MAX_EML_BYTES, parseEml } from "@/lib/email-parser/eml";
import { analyzeWithOptions } from "@/lib/analysis/service";
import { saveEmailAnalysis } from "@/lib/analysis/persist";
import { isServerPersistenceConfigured, isSupabaseConfigured } from "@/lib/supabase/config";
import { validateEmlFileMetadata } from "@/lib/email-parser/validation";

export const runtime = "nodejs";
export const maxDuration = 15;

export async function POST(request: NextRequest) {
  const auth = await authenticateApi(request);
  if (auth.response) return auth.response;
  const declaredSize = Number(request.headers.get("content-length"));
  if (!Number.isFinite(declaredSize) || declaredSize <= 0) return jsonError("A bounded upload size is required.", 411, "LENGTH_REQUIRED");
  if (declaredSize > MAX_EML_BYTES + 32_000) return jsonError("EML file is larger than the 2 MB limit.", 413, "FILE_TOO_LARGE");
  let form: FormData;
  try { form = await request.formData(); } catch { return jsonError("Upload could not be read as multipart form data.", 400, "INVALID_UPLOAD"); }
  const file = form.get("file");
  if (!(file instanceof File)) return jsonError("Choose an EML file to analyze.", 400, "FILE_REQUIRED");
  const fileValidationError = validateEmlFileMetadata(file);
  if (fileValidationError) return jsonError(fileValidationError.message, fileValidationError.status, fileValidationError.code);
  const raw = await file.text();
  let parsed;
  try { parsed = parseEml(raw); } catch { return jsonError("The EML file is malformed or too large to parse.", 400, "MALFORMED_EML"); }
  if (!parsed.input.body) return jsonError("No readable message body was found in this EML file.", 400, "EMPTY_MESSAGE");
  const shareUrlsWithProviders = form.get("shareUrlsWithProviders") === "true";
  const allowMlProcessing = form.get("allowMlProcessing") === "true";
  const identity = auth.identity && "user" in auth.identity ? auth.identity : null;
  let analysis;
  try { analysis = await analyzeWithOptions(parsed.input, { shareUrlsWithProviders, allowMlProcessing, supabase: identity?.supabase || null, user: identity?.user || null }); }
  catch { return jsonError("Analysis service is temporarily unavailable.", 503, "ANALYSIS_UNAVAILABLE"); }
  let saved = false;
  let analysisId: string | null = null;
  if (identity && isSupabaseConfigured()) {
    try { const result = await saveEmailAnalysis(identity.user, "eml", parsed.input, analysis); saved = result.saved; analysisId = result.id; }
    catch { saved = false; analysisId = null; }
  }
  const saveNotice = saved ? "Saved to your analysis history." : identity
    ? isServerPersistenceConfigured() ? "Analysis completed, but the server could not save it. Check database setup." : "Analysis completed in memory. Server-side database writes are not configured, so it was not saved."
    : "Analysis completed in memory. Sign in to a configured workspace to save results.";
  return NextResponse.json({ ok: true, analysis, saved, analysisId, saveNotice, storedMessageContent: false, extracted: { sender: parsed.input.sender, recipient: parsed.input.recipient, replyTo: parsed.input.replyTo, subject: parsed.input.subject, date: parsed.date, attachments: parsed.attachmentMetadata, warnings: parsed.warnings } });
}

