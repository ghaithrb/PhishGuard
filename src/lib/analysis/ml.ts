export interface MlPrediction { label: "phishing" | "legitimate"; confidence: number; modelVersion: string }

export async function requestMlPrediction(text: string): Promise<MlPrediction | null> {
  const endpoint = process.env.ML_SERVICE_URL;
  const apiKey = process.env.ML_SERVICE_API_KEY;
  if (!endpoint || !apiKey) return null;
  let url: URL;
  try { url = new URL(endpoint); } catch { return null; }
  const localHttp = process.env.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname);
  if ((url.protocol !== "https:" && !localHttp) || url.username || url.password) return null;
  try {
    const response = await fetch(new URL("/predict", url), {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ text: text.slice(0, 100_000) }),
    });
    if (!response.ok) return null;
    const result = await response.json() as Partial<MlPrediction>;
    if (!("phishing" === result.label || "legitimate" === result.label) || typeof result.confidence !== "number" || result.confidence < 0 || result.confidence > 1 || typeof result.modelVersion !== "string") return null;
    return result as MlPrediction;
  } catch { return null; }
}
