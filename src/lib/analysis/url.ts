import type { Finding, UrlInspection } from "@/lib/analysis/types";

const SHORTENERS = new Set(["bit.ly", "t.co", "tinyurl.com", "goo.gl", "ow.ly", "is.gd", "buff.ly", "cutt.ly", "rebrand.ly"]);

function isPrivateOrLocalHost(host: string): boolean {
  const value = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (value === "localhost" || value.endsWith(".localhost") || value.endsWith(".local") || value.endsWith(".internal")) return true;
  const octets = value.split(".").map(Number);
  if (octets.length === 4 && octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)) {
    const [a, b, c, d] = octets;
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 255 && b === 255 && c === 255 && d === 255)
      || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31) || (a === 192 && (b === 168 || (b === 0 && c === 0) || (b === 88 && c === 99) || (b === 0 && c === 2) || (b === 51 && c === 100)))
      || (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) || (a === 203 && b === 0 && c === 113);
  }
  if (value === "::" || value === "::1" || value.startsWith("::ffff:")) return true;
  if (value.includes(":") && (!/^2[0-9a-f]{3}:/i.test(value) || /^2001:db8:/i.test(value))) return true;
  return false;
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
  if (isPrivateOrLocalHost(hostname)) add("url-private-host", "high", "Non-public or reserved destination", "This address is local, private, or reserved and is not submitted to threat providers.", hostname, 70);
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
    const cleaned = raw.replace(/[),.;!?\]}>'"]+$/g, "");
    const candidate = cleaned.startsWith("www.") ? `https://${cleaned}` : cleaned;
    const checked = inspectUrl(candidate);
    if (checked.normalized && !seen.has(checked.normalized)) {
      seen.add(checked.normalized);
      urls.push(candidate);
    }
    if (urls.length >= 50) break;
  }
  return urls;
}

