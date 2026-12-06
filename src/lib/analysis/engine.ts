import type { AnalysisInput, AnalysisResult, CategorySignal, Finding } from "./types.ts";
import { extractUrls, inspectUrl } from "./url.ts";
import type { ProviderResult } from "../threat-intelligence/providers.ts";

const WEIGHTS = { url: 30, authentication: 20, sender: 15, ml: 25, content: 10 } as const;

export interface AnalysisOptions { reputation?: ProviderResult[]; ml?: { label: "phishing" | "legitimate"; confidence: number; modelVersion: string } | null }

function emailDomain(address: string) {
  const normalized = address.trim().match(/<([^<>]+)>/)?.[1] || address.trim();
  const match = normalized.match(/@([^\s<>]+)$/);
  return match?.[1]?.toLowerCase().replace(/[>.]+$/g, "") ?? null;
}

function authenticationSignal(headers: Record<string, string>) {
  const auth = Object.entries(headers).find(([name]) => name.toLowerCase() === "authentication-results")?.[1] || "";
  if (!auth) return { available: false, risk: 0, findings: [] as Finding[] };
  const authserv = auth.match(/^\s*([^;\s]+)/)?.[1]?.toLowerCase() || "";
  const trusted = (process.env.TRUSTED_AUTH_SERVERS || "").split(",").map((item) => item.trim().toLowerCase()).filter(Boolean);
  if (!authserv || !trusted.includes(authserv)) {
    const finding: Finding = { id: "auth-unverified-header", category: "authentication", severity: "info", title: "Authentication header is unverified", description: "This Authentication-Results value was supplied with the message and could be forged. It is shown as context, not used to confirm authentication.", evidence: `authserv-id: ${authserv || "missing"}`, recommendation: "Only trust authentication results added by your receiving mail gateway.", risk: 0 };
    return { available: false, risk: 0, findings: [finding] };
  }
  const findings: Finding[] = [];
  for (const mechanism of ["spf", "dkim", "dmarc"] as const) {
    const match = auth.match(new RegExp(`\\b${mechanism}\\s*=\\s*([a-z]+)`, "i"));
    if (!match) continue;
    const result = match[1].toLowerCase();
    if (["fail", "softfail", "permerror", "temperror"].includes(result)) {
      const risk = result === "fail" ? 45 : 30;
      findings.push({ id: `auth-${mechanism}-${result}`, category: "authentication", severity: result === "fail" ? "high" : "medium", title: `${mechanism.toUpperCase()} ${result}`, description: `The available Authentication-Results header reports ${mechanism.toUpperCase()} ${result}.`, evidence: `${mechanism}=${result}`, recommendation: "Verify the message with the organization that supposedly sent it.", risk });
    }
  }
  const risk = findings.length ? Math.min(100, Math.max(...findings.map((finding) => finding.risk)) + (findings.length > 1 ? 15 : 0)) : 0;
  return { available: true, risk, findings };
}

export function analyzeMessage(input: AnalysisInput, options: AnalysisOptions = {}): AnalysisResult {
  const findings: Finding[] = [];
  const urls = extractUrls(`${input.subject || ""}\n${input.body}` ).map(inspectUrl);
  const content = `${input.subject || ""}\n${input.body}`.slice(0, 200_000);
  const add = (finding: Finding) => findings.push(finding);

  const contentRules = [
    { id: "urgent-pressure", regex: /\b(urgent|immediately|act now|within 24 hours|final warning|suspended today)\b/i, title: "Urgency or pressure language", description: "The message pressures the reader to act quickly, a common social engineering tactic.", risk: 18 },
    { id: "credential-request", regex: /\b(enter|confirm|verify|validate|reset)\b.{0,50}\b(password|credentials|account|login|sign[ -]?in)\b/i, title: "Account or credential request", description: "The message asks the reader to verify account access or credentials.", risk: 42 },
    { id: "payment-request", regex: /\b(gift card|wire transfer|bank details|payment details|crypto(?:currency)?|invoice overdue)\b/i, title: "Financial action requested", description: "The message refers to a payment or financial transfer.", risk: 32 },
    { id: "secret-request", regex: /\b(send|share|reply with|provide)\b.{0,45}\b(password|one[- ]time code|verification code|recovery code|secret key)\b/i, title: "Sensitive information requested", description: "The message asks to send a password or authentication secret.", risk: 55 },
    { id: "html-form", regex: /\[html contains an embedded form\]/i, title: "HTML message contains a form", description: "The message includes an HTML form that could collect information. The message HTML was not rendered or executed.", risk: 40 },
    { id: "html-script-link", regex: /\[html link uses a script url\]/i, title: "HTML link uses a script URL", description: "A message link uses a script scheme instead of a web URL.", risk: 65 },
  ];
  for (const rule of contentRules) if (rule.regex.test(content)) add({ id: rule.id, category: "content", severity: rule.risk > 40 ? "high" : "medium", title: rule.title, description: rule.description, evidence: rule.regex.exec(content)?.[0]?.slice(0, 120) || "Matched message text", recommendation: "Contact the organization through a known channel before sharing information or taking action.", risk: rule.risk });

  const senderDomain = input.sender ? emailDomain(input.sender) : null;
  const replyDomain = input.replyTo ? emailDomain(input.replyTo) : null;
  if (senderDomain && replyDomain && senderDomain !== replyDomain) add({ id: "reply-to-mismatch", category: "sender", severity: "high", title: "Reply-To differs from sender domain", description: "Replies would go to a different domain than the visible sender.", evidence: `${senderDomain} → ${replyDomain}`, recommendation: "Do not reply with sensitive information; confirm the sender through another channel.", risk: 58 });
  if (senderDomain && /\d{4,}|-{2,}|\.(?:support|verify|security|account)\./i.test(senderDomain)) add({ id: "sender-domain-pattern", category: "sender", severity: "low", title: "Sender domain has unusual patterns", description: "The sender domain contains patterns sometimes used in deceptive lookalike domains.", evidence: senderDomain, recommendation: "Compare the sender domain with the organization’s official domain.", risk: 20 });

  urls.forEach((url) => findings.push(...url.findings));
  if (options.reputation) {
    const hits = options.reputation.filter((provider) => provider.verdict === "malicious");
    if (hits.length) findings.push({ id: "provider-reputation-hit", category: "reputation", severity: "critical", title: "Threat intelligence match", description: `${hits.length} configured provider(s) returned a malicious match.`, evidence: hits.map((item) => `${item.attribution}: ${item.detail}`).join("; "), recommendation: "Do not visit this URL. Report the message through your organization’s security process.", risk: Math.min(100, 75 + 10 * (hits.length - 1)) });
  }
  const auth = authenticationSignal(input.headers || {});
  findings.push(...auth.findings);

  const categories: CategorySignal[] = [];
  const hasAnyUrl = urls.length > 0;
  const reputationRisk = options.reputation?.some((item) => item.verdict === "malicious") ? 100 : 0;
  const heuristicUrlRisk = urls.length ? Math.min(65, Math.max(...urls.map((url) => url.findings.reduce((sum, item) => sum + item.risk, 0)))) : 0;
  categories.push({ category: "url", available: hasAnyUrl, risk: Math.max(heuristicUrlRisk, reputationRisk), note: hasAnyUrl ? `${urls.length} link(s) inspected without opening; provider reputation is separate` : "No URLs were present" });
  categories.push({ category: "authentication", available: auth.available, risk: auth.risk, note: auth.available ? "Authentication-Results from a configured trusted gateway" : input.headers?.["authentication-results"] ? "Unverified authentication header ignored for scoring" : "Authentication evidence not present" });
  categories.push({ category: "sender", available: Boolean(senderDomain), risk: findings.filter((item) => item.category === "sender").reduce((risk, item) => Math.max(risk, item.risk), 0), note: senderDomain ? "Sender domain inspected" : "Sender address not provided" });
  const mlRisk = options.ml ? (options.ml.label === "phishing" ? options.ml.confidence : 1 - options.ml.confidence) * 100 : 0;
  categories.push({ category: "ml", available: Boolean(options.ml), risk: mlRisk, note: options.ml ? `Prediction from model ${options.ml.modelVersion}` : "No trained prediction model is configured" });
  categories.push({ category: "content", available: Boolean(input.subject?.trim() || input.body.trim()), risk: findings.filter((item) => item.category === "content").reduce((risk, item) => Math.max(risk, item.risk), 0), note: input.subject?.trim() || input.body.trim() ? "Subject and body heuristics inspected" : "No message text provided" });

  const available = categories.filter((category) => category.available && category.category in WEIGHTS);
  const availableWeight = available.reduce((sum, signal) => sum + WEIGHTS[signal.category as keyof typeof WEIGHTS], 0);
  const coveragePercent = Math.round(availableWeight);
  const riskScore = availableWeight ? Math.min(100, Math.round(available.reduce((sum, signal) => sum + signal.risk * WEIGHTS[signal.category as keyof typeof WEIGHTS], 0) / availableWeight)) : 0;
  let verdict: AnalysisResult["verdict"] = riskScore >= 70 ? "PHISHING" : riskScore >= 30 ? "SUSPICIOUS" : "SAFE";
  if (verdict === "SAFE" && coveragePercent < 35) verdict = "SUSPICIOUS";
  const summary = verdict === "SAFE"
    ? `No strong phishing signals were found in the evidence available (${coveragePercent}% of weighted checks). This does not guarantee the message is safe.`
    : verdict === "PHISHING"
      ? `Multiple strong risk signals were found (${coveragePercent}% of weighted checks were available). Treat this message as potentially malicious.`
      : `The available evidence needs review (${coveragePercent}% of weighted checks). Confirm the sender before taking action.`;
  const recommendations = [...new Set(findings.map((finding) => finding.recommendation))];
  if (!recommendations.length || verdict === "SAFE") recommendations.push("If the message is unexpected, confirm it with the sender using contact details you already trust.");

  return {
    verdict, riskScore, coveragePercent, scoreIsProbability: false, summary,
    findings: findings.sort((a, b) => b.risk - a.risk), categories, urls,
    ml: { available: Boolean(options.ml), label: options.ml?.label || null, confidence: options.ml?.confidence ?? null, modelVersion: options.ml?.modelVersion || null },
    providerResults: options.reputation || [],
    recommendations, createdAt: new Date().toISOString(),
  };
}

