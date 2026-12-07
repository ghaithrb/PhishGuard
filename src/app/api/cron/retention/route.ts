import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

async function runRetention(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") || "";
  const expected = secret ? `Bearer ${secret}` : "";
  const headerBytes = Buffer.from(header);
  const expectedBytes = Buffer.from(expected);
  const authorized = expectedBytes.length > 0 && headerBytes.length === expectedBytes.length && timingSafeEqual(headerBytes, expectedBytes);
  if (!authorized) return NextResponse.json({ ok: false, error: { code: "UNAUTHORIZED", message: "Unauthorized." } }, { status: 401 });
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ ok: false, error: { code: "NOT_CONFIGURED", message: "Retention cleanup is not configured." } }, { status: 503 });
  const { data, error } = await admin.rpc("delete_expired_analyses");
  if (error) return NextResponse.json({ ok: false, error: { code: "CLEANUP_FAILED", message: "Retention cleanup could not run." } }, { status: 500 });
  return NextResponse.json({ ok: true, deleted: Number(data) || 0 }, { headers: { "cache-control": "no-store" } });
}

export async function GET(request: NextRequest) { return runRetention(request); }
export async function POST(request: NextRequest) { return runRetention(request); }

