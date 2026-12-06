export interface MlPrediction { label: "phishing" | "legitimate"; confidence: number; modelVersion: string }

export async function requestMlPrediction(text: string): Promise<MlPrediction | null> {
  const endpoint = process.env.ML_SERVICE_URL;
  if (!endpoint || !process.env.ML_SERVICE_API_KEY) return null;
  let url: URL;
  try { url = new URL(endpoint); } catch { return null; }
  if (!(["http:", "https:"].includes(url.protocol))) return null;
  try {
    const response = await fetch(new URL("/predict", url), {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.ML_SERVICE_API_KEY}` },
      body: JSON.stringify({ text: text.slice(0, 100_000) }),
    });
    if (!response.ok) return null;
    const result = await response.json() as Partial<MlPrediction>;
    if (!(["phishing", "legitimate"].includes(result.label || "")) || typeof result.confidence !== "number" || result.confidence < 0 || result.confidence > 1 || typeof result.modelVersion !== "string") return null;
    return result as MlPrediction;
  } catch { return null; }
}

