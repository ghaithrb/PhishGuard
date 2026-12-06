import type { AnalysisInput } from "../analysis/types.ts";

export const MAX_EML_BYTES = 2 * 1024 * 1024;
const MAX_PARTS = 100;
const MAX_DEPTH = 8;

export interface ParsedEmail {
  input: AnalysisInput;
  date: string | null;
  messageId: string | null;
  attachmentMetadata: Array<{ filename: string | null; contentType: string; sizeBytes: number | null }>;
  warnings: string[];
}

function decodeHeader(value: string) {
  return value.replace(/=\?([^?]+)\?([bq])\?([^?]*)\?=/gi, (_whole, charset: string, encoding: string, data: string) => {
    try {
      const bytes = encoding.toLowerCase() === "b"
        ? Buffer.from(data, "base64")
        : Buffer.from(data.replace(/_/g, " ").replace(/=([a-f\d]{2})/gi, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16))), "binary");
      return new TextDecoder(charset, { fatal: false }).decode(bytes);
    } catch {
      return data;
    }
  });
}

function parseHeaders(source: string): { headers: Record<string, string>; body: string } {
  const normalized = source.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const split = normalized.indexOf("\n\n");
  const headerBlock = split < 0 ? normalized : normalized.slice(0, split);
  const body = split < 0 ? "" : normalized.slice(split + 2);
  const headers: Record<string, string> = {};
  let currentName = "";
  for (const line of headerBlock.split("\n").slice(0, 500)) {
    if (/^[ \t]/.test(line) && currentName) {
      headers[currentName] += ` ${line.trim()}`;
      continue;
    }
    const separator = line.indexOf(":");
    if (separator <= 0) continue;
    currentName = line.slice(0, separator).trim().toLowerCase();
    const value = line.slice(separator + 1).trim();
    headers[currentName] = headers[currentName] ? `${headers[currentName]}, ${value}` : value;
  }
  return { headers, body };
}

export function parseRawHeaders(raw: string) {
  const { headers } = parseHeaders(raw.slice(0, 20_000));
  return Object.fromEntries(Object.entries(headers)
    .filter(([name]) => ["authentication-results", "received-spf", "dkim-signature", "received"].includes(name))
    .map(([name, value]) => [name, value.slice(0, 4000)]));
}

function decodeBody(body: string, transferEncoding: string) {
  const encoding = transferEncoding.toLowerCase().trim();
  if (encoding === "base64") {
    try { return Buffer.from(body.replace(/\s/g, ""), "base64").toString("utf8"); } catch { return ""; }
  }
  if (encoding === "quoted-printable") {
    const bytes = body.replace(/=\n/g, "").replace(/=([a-f\d]{2})/gi, (_match, hex: string) => String.fromCharCode(parseInt(hex, 16)));
    return Buffer.from(bytes, "binary").toString("utf8");
  }
  return body;
}

function decodedByteLength(body: string, transferEncoding: string) {
  const encoding = transferEncoding.toLowerCase().trim();
  if (encoding === "base64") return Buffer.from(body.replace(/\s/g, ""), "base64").byteLength;
  if (encoding === "quoted-printable") return Buffer.byteLength(body.replace(/=\n/g, "").replace(/=([a-f\d]{2})/gi, (_match, hex: string) => String.fromCharCode(parseInt(hex, 16))), "binary");
  return Buffer.byteLength(body, "utf8");
}

function htmlToText(html: string) {
  const destinations: string[] = [];
  for (const match of html.matchAll(/<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))[^>]*>/gi)) {
    const target = (match[1] || match[2] || match[3] || "").replace(/&amp;/gi, "&").trim();
    if (/^https?:\/\//i.test(target) || /^www\./i.test(target)) destinations.push(`HTML link destination: ${target}`);
    else if (/^(?:javascript|data|vbscript):/i.test(target)) destinations.push("[HTML link uses a script URL]");
    if (destinations.length >= 50) break;
  }
  if (/<form\b/i.test(html)) destinations.push("[HTML contains an embedded form]");
  return `${decodeHeader(html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|head)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6])\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">").replace(/&quot;/gi, '"').replace(/&#0*39;/gi, "'")
    .replace(/&#(\d+);/g, (_match, num: string) => safeCodePoint(Number(num)))
    .replace(/&#x([\da-f]+);/gi, (_match, num: string) => safeCodePoint(parseInt(num, 16)))
    .replace(/[ \t]+/g, " ").replace(/\n\s*\n\s*\n/g, "\n\n"))}\n${destinations.join("\n")}`;
}

function safeCodePoint(value: number) {
  return value >= 0 && value <= 0x10ffff ? String.fromCodePoint(value) : " ";
}

interface MimePart { contentType: string; disposition: string; headers: Record<string, string>; body: string }

function collectParts(source: string, depth = 0, budget = { parts: 0 }): MimePart[] {
  if (depth > MAX_DEPTH || budget.parts++ >= MAX_PARTS) return [];
  const { headers, body } = parseHeaders(source);
  const contentType = headers["content-type"] || "text/plain; charset=utf-8";
  const disposition = headers["content-disposition"] || "";
  const boundary = contentType.match(/boundary\s*=\s*(?:"([^"]+)"|([^;\s]+))/i);
  if (/multipart\//i.test(contentType) && boundary) {
    const marker = `--${boundary[1] || boundary[2]}`;
    return body.split(marker).filter((part) => part.trim() && !part.trim().startsWith("--")).flatMap((part) => collectParts(part.replace(/^\s+|\s+$/g, ""), depth + 1, budget));
  }
  return [{ contentType, disposition, headers, body }];
}

function contentTypeName(contentType: string) { return contentType.split(";")[0].trim().toLowerCase(); }

export function parseEml(raw: string): ParsedEmail {
  if (Buffer.byteLength(raw, "utf8") > MAX_EML_BYTES) throw new Error("EML file is larger than the 2 MB limit.");
  const top = parseHeaders(raw.slice(0, MAX_EML_BYTES));
  const parts = collectParts(raw);
  const attachments: ParsedEmail["attachmentMetadata"] = [];
  const textParts: string[] = [];
  const htmlParts: string[] = [];
  for (const part of parts) {
    const type = contentTypeName(part.contentType);
    const filename = part.disposition.match(/filename\*?\s*=\s*(?:UTF-8''|"?)([^";]+)/i)?.[1]?.trim() || null;
    const isAttachment = /attachment/i.test(part.disposition) || Boolean(filename) || (!type.startsWith("text/") && !type.startsWith("multipart/"));
    if (isAttachment) {
      attachments.push({ filename: filename ? decodeHeader(filename).slice(0, 255) : null, contentType: type.slice(0, 100), sizeBytes: decodedByteLength(part.body, part.headers["content-transfer-encoding"] || "") || null });
      continue;
    }
    const decoded = decodeBody(part.body, part.headers["content-transfer-encoding"] || "");
    if (type === "text/plain") textParts.push(decoded);
    else if (type === "text/html") htmlParts.push(htmlToText(decoded));
  }
  const body = [...textParts, ...htmlParts].filter(Boolean).join("\n").slice(0, 200_000);
  const headers = top.headers;
  const input: AnalysisInput = {
    sender: decodeHeader(headers.from || "").slice(0, 320),
    recipient: decodeHeader(headers.to || "").slice(0, 320),
    replyTo: decodeHeader(headers["reply-to"] || "").slice(0, 320),
    subject: decodeHeader(headers.subject || "").slice(0, 998),
    body,
    headers: Object.fromEntries(Object.entries(headers).filter(([name]) => ["authentication-results", "received-spf", "dkim-signature", "received"].includes(name)).map(([name, value]) => [name, value.slice(0, 4000)])),
  };
  return {
    input, date: headers.date || null, messageId: headers["message-id"] || null, attachmentMetadata: attachments,
    warnings: !body ? ["No readable plain-text or HTML body was found."] : [],
  };
}

