import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const localWindows = new Map<string, { count: number; reset: number }>();
const MAX_LOCAL_BUCKETS = 10_000;

export async function consumeRateLimit(key: string, limit = 20, windowSeconds = 60) {
  const admin = createSupabaseAdminClient();
  if (admin) {
    const { data, error } = await admin.rpc("consume_rate_limit", {
      p_key: key,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (!error && data && typeof data === "object") {
      const result = data as { allowed?: boolean; retry_after?: number };
      return { allowed: Boolean(result.allowed), retryAfter: Math.max(1, Number(result.retry_after) || 1) };
    }
    // Do not silently replace the shared production limiter with per-instance
    // memory when its database RPC is unavailable.
    if (process.env.NODE_ENV === "production") return { allowed: false, retryAfter: 60 };
  }
  // Vercel instances do not share memory, so require the shared limiter in prod.
  if (process.env.NODE_ENV === "production") return { allowed: false, retryAfter: 60 };
  const now = Date.now();
  const current = localWindows.get(key);
  if (!current || now >= current.reset) {
    if (localWindows.size >= MAX_LOCAL_BUCKETS) {
      for (const [bucketKey, bucket] of localWindows) if (bucket.reset <= now) localWindows.delete(bucketKey);
      if (localWindows.size >= MAX_LOCAL_BUCKETS) return { allowed: false, retryAfter: windowSeconds };
    }
    localWindows.set(key, { count: 1, reset: now + windowSeconds * 1000 });
    return { allowed: true, retryAfter: windowSeconds };
  }
  if (current.count >= limit) return { allowed: false, retryAfter: Math.ceil((current.reset - now) / 1000) };
  current.count += 1;
  return { allowed: true, retryAfter: Math.ceil((current.reset - now) / 1000) };
}

