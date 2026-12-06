import test from "node:test";
import assert from "node:assert/strict";
import { analyzeMessage } from "../src/lib/analysis/engine.ts";
import { extractUrls, inspectUrl } from "../src/lib/analysis/url.ts";

test("URL inspection normalizes a web URL and removes its fragment", () => {
  const result = inspectUrl("https://example.com/path#private-fragment");
  assert.equal(result.normalized, "https://example.com/path");
  assert.equal(result.hostname, "example.com");
  assert.equal(result.isPublicHttpUrl, true);
});

test("private destinations are identified without being fetched", () => {
  const result = inspectUrl("http://127.0.0.1/admin");
  assert.equal(result.isPublicHttpUrl, false);
  assert.ok(result.findings.some((finding) => finding.id === "url-private-host"));
});

test("URL extraction deduplicates links and trims punctuation", () => {
  assert.deepEqual(extractUrls("See https://example.com/a). Then https://example.com/a."), ["https://example.com/a"]);
});

test("a single shortener does not produce a phishing verdict", () => {
  const result = analyzeMessage({ body: "Please review this link: https://bit.ly/abc123" });
  assert.notEqual(result.verdict, "PHISHING");
  assert.equal(result.scoreIsProbability, false);
  assert.equal(result.ml.available, false);
});

test("unverified Authentication-Results is shown but excluded from scoring", () => {
  const old = process.env.TRUSTED_AUTH_SERVERS;
  delete process.env.TRUSTED_AUTH_SERVERS;
  try {
    const result = analyzeMessage({ body: "Hello, this is a routine update.", headers: { "authentication-results": "mx.attacker.test; spf=pass" } });
    const signal = result.categories.find((item) => item.category === "authentication");
    assert.equal(signal?.available, false);
    assert.ok(result.findings.some((finding) => finding.id === "auth-unverified-header"));
  } finally {
    if (old === undefined) delete process.env.TRUSTED_AUTH_SERVERS;
    else process.env.TRUSTED_AUTH_SERVERS = old;
  }
});

test("independent authentication, sender, URL, content, and provider evidence can raise a phishing verdict", () => {
  const old = process.env.TRUSTED_AUTH_SERVERS;
  process.env.TRUSTED_AUTH_SERVERS = "mx.example.test";
  try {
    const result = analyzeMessage({
      sender: "billing@bank.example", replyTo: "reply@attacker.example",
      subject: "Urgent action required",
      body: "Verify your password immediately at https://192.168.1.7/account",
      headers: { "authentication-results": "mx.example.test; spf=fail dkim=fail dmarc=fail" },
    }, { reputation: [{ provider: "URLhaus", attribution: "URLhaus", verdict: "malicious", detail: "test listing" }] });
    assert.equal(result.verdict, "PHISHING");
    assert.ok(result.riskScore >= 70);
    assert.equal(result.coveragePercent, 75);
  } finally {
    if (old === undefined) delete process.env.TRUSTED_AUTH_SERVERS;
    else process.env.TRUSTED_AUTH_SERVERS = old;
  }
});
