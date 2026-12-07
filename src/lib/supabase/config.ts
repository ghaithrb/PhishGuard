export function isSecureSupabaseUrl(url = process.env.NEXT_PUBLIC_SUPABASE_URL): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const localHttp = process.env.NODE_ENV !== "production" && parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname);
    return parsed.protocol === "https:" || localHttp;
  } catch { return false; }
}

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) && isSecureSupabaseUrl();
}

export function isServerPersistenceConfigured(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY) && isSecureSupabaseUrl();
}

