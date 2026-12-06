import { createHash } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { Finding } from "@/lib/analysis/types";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface ProviderResult {
  provider: "Google Safe Browsing" | "URLhaus" | "VirusTotal";
  verdict: "malicious" | "clean" | "unknown" | "error";
  attribution: string;
  detail: string;
  cacheForSeconds?: number;
}

export function providerFailures(): ProviderResult[] {
  return ["Google Safe Browsing", "URLhaus", "VirusTotal"].map((provider) => ({
    provider: provider as ProviderResult["provider"], verdict: "error", attribution: provider,
    detail: "Provider lookup could not be completed.",
  }));
}

const urlHash = (url: string) => createHash("sha256").update(url).digest("hex");

async function timedFetch(input: string | URL, init?: RequestInit) {
  return fetch(input, { ...init, cache: "no-store", signal: AbortSignal.timeout(3500), redirect: "error" });
}

async function safeBrowsing(url: string): Promise<ProviderResult> {
  const key = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  const base = { provider: "Google Safe Browsing" as const, attribution: "Google Safe Browsing" };
  if (!key) return { ...base, verdict: "unknown", detail: "Provider not configured." };
  const response = await timedFetch(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ client: { clientId: "phishguard", clientVersion: "1.0" }, threatInfo: { threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"], platformTypes: ["ANY_PLATFORM"], threatEntryTypes: ["URL"], threatEntries: [{ url }] } }),
  });
  if (!response.ok) return { ...base, verdict: "error", detail: `Provider returned HTTP ${response.status}.` };
  const data = await response.json() as { matches?: Array<{ cacheDuration?: string }> };
  const cacheDurations = (data.matches || []).map((match) => Number(match.cacheDuration?.replace(/s$/, ""))).filter((value) => Number.isFinite(value) && value > 0);
  return { ...base, verdict: data.matches?.length ? "malicious" : "clean", detail: data.matches?.length ? "URL matched a listed threat category." : "No threat match returned.", cacheForSeconds: cacheDurations.length ? Math.floor(Math.min(...cacheDurations)) : undefined };
}

async function urlhaus(url: string): Promise<ProviderResult> {
  const base = { provider: "URLhaus" as const, attribution: "URLhaus (abuse.ch)" };
  const headers = new Headers({ "content-type": "application/x-www-form-urlencoded", "user-agent": "PhishGuard/1.0 security-analysis" });
  const auth = process.env.URLHAUS_AUTH_KEY;
  if (auth) headers.set("Auth-Key", auth);
  const response = await timedFetch("https://urlhaus-api.abuse.ch/v1/url/", { method: "POST", headers, body: new URLSearchParams({ url }) });
  if (!response.ok) return { ...base, verdict: "error", detail: `Provider returned HTTP ${response.status}.` };
  const data = await response.json() as { query_status?: string; threat?: string };
  if (data.query_status === "ok") return { ...base, verdict: "malicious", detail: `Listed by URLhaus${data.threat ? ` as ${data.threat}` : ""}.` };
  if (data.query_status === "no_results") return { ...base, verdict: "clean", detail: "No URLhaus listing returned." };
  return { ...base, verdict: "unknown", detail: "Provider returned an unrecognized status." };
}

async function virusTotal(url: string): Promise<ProviderResult> {
  const key = process.env.VIRUSTOTAL_API_KEY;
  const base = { provider: "VirusTotal" as const, attribution: "VirusTotal" };
  if (!key) return { ...base, verdict: "unknown", detail: "Provider not configured." };
  const id = Buffer.from(url).toString("base64url");
  const response = await timedFetch(`https://www.virustotal.com/api/v3/urls/${id}`, { headers: { "x-apikey": key } });
  if (response.status === 404) return { ...base, verdict: "unknown", detail: "URL has not been analyzed by this provider." };
  if (!response.ok) return { ...base, verdict: "error", detail: `Provider returned HTTP ${response.status}.` };
  const data = await response.json() as { data?: { attributes?: { last_analysis_stats?: { malicious?: number; suspicious?: number } } } };
  const stats = data.data?.attributes?.last_analysis_stats;
  const hits = (stats?.malicious || 0) + (stats?.suspicious || 0);
  return { ...base, verdict: hits ? "malicious" : "clean", detail: hits ? `${hits} engine(s) flagged the URL.` : "No malicious or suspicious engine votes returned." };
}

async function cachedProvider(supabase: SupabaseClient | null, user: User | null, url: string, provider: ProviderResult["provider"], run: (url: string) => Promise<ProviderResult>) {
  const admin = supabase && user ? createSupabaseAdminClient() : null;
  const hash = urlHash(url);
  if (admin && user) {
    const { data } = await admin.from("threat_intelligence").select("verdict,details,expires_at").eq("user_id", user.id).eq("indicator_hash", hash).eq("provider", provider).maybeSingle();
    if (data && Date.parse(data.expires_at) > Date.now()) {
      const details = data.details as { detail?: string };
      return { provider, verdict: data.verdict as ProviderResult["verdict"], attribution: provider, detail: details.detail || "Cached provider result." };
    }
  }
  let result: ProviderResult;
  try { result = await run(url); }
  catch { result = { provider, verdict: "error", attribution: provider, detail: "Provider request failed or timed out." }; }
  if (admin && user && result.verdict === "malicious" && result.cacheForSeconds && result.cacheForSeconds > 0) {
    await admin.from("threat_intelligence").upsert({
      user_id: user.id, indicator_type: "url", indicator_hash: hash, provider,
      verdict: result.verdict, details: { detail: result.detail },
      checked_at: new Date().toISOString(), expires_at: new Date(Date.now() + result.cacheForSeconds * 1000).toISOString(),
    }, { onConflict: "user_id,indicator_hash,provider" });
  }
  return result;
}

export async function checkUrlReputation(url: string, supabase: SupabaseClient | null = null, user: User | null = null) {
  const configured: Array<[ProviderResult["provider"], (url: string) => Promise<ProviderResult>]> = [
    ["Google Safe Browsing", safeBrowsing], ["URLhaus", urlhaus], ["VirusTotal", virusTotal],
  ];
  return Promise.all(configured.map(([name, run]) => cachedProvider(supabase, user, url, name, run)));
}

export function reputationFindings(results: ProviderResult[]): Finding[] {
  const malicious = results.filter((result) => result.verdict === "malicious");
  if (!malicious.length) return [];
  return [{
    id: "provider-reputation-hit", category: "reputation", severity: "critical",
    title: "Threat intelligence match", description: `${malicious.length} configured provider(s) returned a malicious match.`,
    evidence: malicious.map((result) => `${result.attribution}: ${result.detail}`).join("; "),
    recommendation: "Do not visit this URL. Report the message through your organization’s security process.", risk: Math.min(100, 75 + 10 * (malicious.length - 1)),
  }];
}

