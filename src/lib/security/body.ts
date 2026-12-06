import type { NextRequest } from "next/server";

export async function readJsonBody(request: NextRequest, maxBytes: number) {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return { ok: false as const, status: 413, code: "BODY_TOO_LARGE", message: "Request body is too large." };
  const reader = request.body?.getReader();
  if (!reader) return { ok: false as const, status: 400, code: "EMPTY_BODY", message: "Request body is required." };
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return { ok: false as const, status: 413, code: "BODY_TOO_LARGE", message: "Request body is too large." };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false as const, status: 400, code: "BODY_READ_FAILED", message: "Request body could not be read." };
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return { ok: true as const, value: JSON.parse(new TextDecoder().decode(bytes)) as unknown }; }
  catch { return { ok: false as const, status: 400, code: "INVALID_JSON", message: "Request body must be valid JSON." }; }
}

