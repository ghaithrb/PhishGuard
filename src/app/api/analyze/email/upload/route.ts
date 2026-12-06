import { NextRequest, NextResponse } from "next/server";
import { authenticateApi } from "@/lib/security/authenticate";
import { jsonError } from "@/lib/security/http";
import { MAX_EML_BYTES, parseEml } from "@/lib/email-parser/eml";
import { analyzeWithOptions } from "@/lib/analysis/service";
import { saveEmailAnalysis } from "@/lib/analysis/persist";
import { isSupabaseConfigured } from "@/lib/supabase/config";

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
  if (!file.name.toLowerCase().endsWith(".eml")) return jsonError("Only .eml files are accepted.", 415, "INVALID_FILE_TYPE");
  if (file.size <= 0 || file.size > MAX_EML_BYTES) return jsonError("EML file must be between 1 byte and 2 MB.", 413, "FILE_TOO_LARGE");
  if (file.type && !["message/rfc822", "application/octet-stream", "text/plain", "application/eml"].includes(file.type.toLowerCase())) return jsonError("The selected file does not have an accepted EML content type.", 415, "INVALID_MIME_TYPE");
  const raw = await file.text();
  let parsed;
  try { parsed = parseEml(raw); } catch { return jsonError("The EML file is malformed or too large to parse.", 400, "MALFORMED_EML"); }
  if (!parsed.input.body) return jsonError("No readable message body was found in this EML file.", 400, "EMPTY_MESSAGE");
  const shareUrlsWithProviders = form.get("shareUrlsWithProviders") === "true";
  const allowMlProcessing = form.get("allowMlProcessing") === "true";
  const identity = auth.identity && "user" in auth.identity ? auth.identity : null;
  const analysis = await analyzeWithOptions(parsed.input, { shareUrlsWithProviders, allowMlProcessing, supabase: identity?.supabase || null, user: identity?.user || null });
  let saved = false;
  let analysisId: string | null = null;
  if (identity && isSupabaseConfigured()) {
    const result = await saveEmailAnalysis(identity.supabase, identity.user, "eml", parsed.input, analysis);
    saved = result.saved; analysisId = result.id;
  }
  return NextResponse.json({ ok: true, analysis, saved, analysisId, storedMessageContent: false, extracted: { sender: parsed.input.sender, recipient: parsed.input.recipient, replyTo: parsed.input.replyTo, subject: parsed.input.subject, date: parsed.date, attachmentCount: parsed.attachmentMetadata.length, warnings: parsed.warnings } });
}

