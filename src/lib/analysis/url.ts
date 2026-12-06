import type { Finding, UrlInspection } from "@/lib/analysis/types";

const SHORTENERS = new Set(["bit.ly", "t.co", "tinyurl.com", "goo.gl", "ow.ly", "is.gd", "buff.ly", "cutt.ly", "rebrand.ly"]);

function isPrivateOrLocalHost(host: string): boolean {
  const value = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (value === "localhost" || value.endsWith(".localhost") || value.endsWith(".local") || value.endsWith(".internal")) return true;
  if (/^(127\.|10\.|192\.168\.|169\.254\.)/.test(value)) return true;
  const match = value.match(/^172\.(\d+)\./);
  if (match && Number(match[1]) >= 16 && Number(match[1]) <= 31) return true;
  return value === "::1" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80:");
}

export function inspectUrl(input: string): UrlInspection {
  const candidate = input.trim().replace(/[),.;!?\]}>'"]+$/g, "");
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { original: input, normalized: null, hostname: null, findings: [], isPublicHttpUrl: false };
  }
  const hostname = parsed.hostname.toLowerCase();
  const http = parsed.protocol === "http:" || parsed.protocol === "https:";
  const publicTarget = http && !isPrivateOrLocalHost(hostname) && !parsed.username && !parsed.password;
  const findings: Finding[] = [];
  const add = (id: string, severity: Finding["severity"], title: string, description: string, evidence: string, risk: number) => findings.push({ id, category: "url", severity, title, description, evidence, recommendation: "Do not open this link unless you have independently confirmed the destination with the sender.", risk });
  if (!http) add("url-non-web-scheme", "high", "Unsupported URL scheme", "Only HTTP and HTTPS links are inspected. This link uses a different scheme.", parsed.protocol, 65);
  if (isPrivateOrLocalHost(hostname)) add("url-private-host", "high", "Local or private destination", "This address points to a local or private network name and is not submitted to threat providers.", hostname, 70);
  if (parsed.username || parsed.password) add("url-embedded-credentials", "high", "Credentials embedded in URL", "The URL contains user information before the hostname, which can disguise its destination.", `${hostname} (credentials omitted)`, 65);
  if (SHORTENERS.has(hostname)) add("url-shortener", "medium", "Link shortener", "The destination is hidden behind a URL shortening service; no redirect was followed.", hostname, 32);
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname)) add("url-ip-host", "high", "IP address used as host", "The link uses a numeric IP address instead of a recognizable domain name.", hostname, 55);
  if (hostname.startsWith("xn--") || hostname.split(".").some((part) => part.startsWith("xn--"))) add("url-idn", "medium", "Internationalized domain", "The domain includes punycode. Review the rendered hostname carefully for lookalike characters.", hostname, 30);
  if (hostname.split(".").length > 5) add("url-deep-subdomain", "low", "Unusually nested hostname", "Many subdomains can make the actual registrable domain harder to recognize.", hostname, 15);
  if (candidate.length > 180) add("url-long", "low", "Unusually long URL", "Long links can hide tracking or confusing path parameters.", `${candidate.length} characters`, 10);
  const normalizedUrl = new URL(parsed.toString());
  normalizedUrl.hash = "";
  return { original: input, normalized: normalizedUrl.toString(), hostname, findings, isPublicHttpUrl: publicTarget };
}

export function extractUrls(text: string): string[] {
  const matches = text.match(/(?:https?:\/\/|www\.)[^\s<>"'`]+/gi) || [];
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const raw of matches) {
    const candidate = raw.startsWith("www.") ? `https://${raw}` : raw;
    const checked = inspectUrl(candidate);
    if (checked.normalized && !seen.has(checked.normalized)) {
      seen.add(checked.normalized);
      urls.push(candidate);
    }
    if (urls.length >= 50) break;
  }
  return urls;
}

