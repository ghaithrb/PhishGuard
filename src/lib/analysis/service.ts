import { analyzeMessage } from "@/lib/analysis/engine";
import { requestMlPrediction } from "@/lib/analysis/ml";
import { checkUrlReputation, providerFailures } from "@/lib/threat-intelligence/providers";
import { extractUrls, inspectUrl } from "@/lib/analysis/url";
import type { AnalysisInput } from "@/lib/analysis/types";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export async function analyzeWithOptions(input: AnalysisInput, options: {
  shareUrlsWithProviders?: boolean; allowMlProcessing?: boolean; supabase?: SupabaseClient | null; user?: User | null;
} = {}) {
  let reputation;
  if (options.shareUrlsWithProviders) {
    const publicUrls = extractUrls(`${input.subject || ""}\n${input.body}`).map(inspectUrl).filter((url) => url.isPublicHttpUrl && url.normalized).slice(0, 3);
    try {
      const results = await Promise.all(publicUrls.map((url) => checkUrlReputation(url.normalized!, options.supabase, options.user)));
      reputation = results.flat();
    } catch { reputation = providerFailures(); }
  }
  const ml = options.allowMlProcessing ? await requestMlPrediction(`${input.subject || ""}\n${input.body}`) : null;
  return analyzeMessage(input, { reputation, ml });
}

