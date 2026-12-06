import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { requestIdentity, peerKey } from "@/lib/security/http";
import { consumeRateLimit } from "@/lib/security/rate-limit";

export async function authenticateApi(request: NextRequest) {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method.toUpperCase()) && request.headers.get("origin") !== request.nextUrl.origin) {
    return { response: NextResponse.json({ ok: false, error: { code: "INVALID_ORIGIN", message: "Request origin is not allowed." } }, { status: 403 }) };
  }
  if (isSupabaseConfigured()) {
    const identity = await requestIdentity();
    if (!identity) return { response: NextResponse.json({ ok: false, error: { code: "UNAUTHORIZED", message: "Sign in to use this feature." } }, { status: 401 }) };
    if ("rateLimited" in identity) return { response: NextResponse.json({ ok: false, error: { code: "RATE_LIMITED", message: "Too many requests. Try again shortly." } }, { status: 429, headers: { "retry-after": String(identity.retryAfter) } }) };
    return { identity };
  }
  const rate = await consumeRateLimit(`guest:${peerKey(request)}`, 8, 60);
  if (!rate.allowed) return { response: NextResponse.json({ ok: false, error: { code: "RATE_LIMITED", message: "Too many requests. Try again shortly." } }, { status: 429, headers: { "retry-after": String(rate.retryAfter) } }) };
  return { identity: null };
}

