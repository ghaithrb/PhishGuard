import "server-only";
import { createClient } from "@supabase/supabase-js";
import { isSecureSupabaseUrl } from "@/lib/supabase/config";

export function createSupabaseAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key || !isSecureSupabaseUrl(url)) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

