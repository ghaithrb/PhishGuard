import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { consumeRateLimit } from "@/lib/security/rate-limit";

export function jsonError(message: string, status: number, code = "REQUEST_FAILED") {
  return NextResponse.json({ ok: false, error: { code, message } }, { status });
}

export async function requestIdentity() {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const rate = await consumeRateLimit(`user:${data.user.id}`, 30, 60);
  if (!rate.allowed) return { rateLimited: true as const, retryAfter: rate.retryAfter };
  return { user: data.user, supabase };
}

export function peerKey(request: import("next/server").NextRequest) {
  return request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
}

