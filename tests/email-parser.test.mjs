import test from "node:test";
import assert from "node:assert/strict";
import { MAX_EML_BYTES, parseEml, parseRawHeaders } from "../src/lib/email-parser/eml.ts";
import { validateEmlFileMetadata } from "../src/lib/email-parser/validation.ts";

test("EML parser extracts message fields, HTML URLs, forms, and attachment metadata only", () => {
  const raw = [
    "From: Billing <billing@bank.example>",
    "To: user@example.net",
    "Subject: =?UTF-8?Q?Urgent_account_notice?=",
    "Message-ID: <test@example.test>",
    "MIME-Version: 1.0",
    "Content-Type: multipart/mixed; boundary=\"mix\"",
    "",
    "--mix",
    "Content-Type: multipart/alternative; boundary=\"alt\"",
    "",
    "--alt",
    "Content-Type: text/plain; charset=utf-8",
    "",
    "Please review your account.",
    "--alt",
    "Content-Type: text/html; charset=utf-8",
    "",
    "<html><body><form action=\"https://bad.example/post\"><a href=\"https://bad.example/login\">Continue</a></form></body></html>",
    "--alt--",
    "--mix",
    "Content-Type: application/octet-stream",
    "Content-Disposition: attachment; filename=\"invoice.bin\"",
    "Content-Transfer-Encoding: base64",
    "",
    "YXR0YWNobWVudCBieXRlcw==",
    "--mix--",
  ].join("\r\n");
  const parsed = parseEml(raw);
  assert.equal(parsed.input.sender, "Billing <billing@bank.example>");
  assert.equal(parsed.input.subject, "Urgent account notice");
  assert.match(parsed.input.body, /https:\/\/bad\.example\/login/);
  assert.match(parsed.input.body, /embedded form/i);
  assert.equal(parsed.attachmentMetadata.length, 1);
  assert.equal(parsed.attachmentMetadata[0].filename, "invoice.bin");
  assert.doesNotMatch(parsed.input.body, /attachment bytes/i);
});

test("raw header parser extracts only bounded security-relevant fields", () => {
  const headers = parseRawHeaders("Authentication-Results: mx.example.test; spf=pass\r\nX-Secret: do not keep\r\n\r\nbody");
  assert.equal(headers["authentication-results"], "mx.example.test; spf=pass");
  assert.equal(Object.hasOwn(headers, "x-secret"), false);
});

test("EML size, extension, and MIME validation rejects unsafe upload metadata", () => {
  assert.equal(validateEmlFileMetadata({ name: "message.eml", type: "message/rfc822", size: 12 }), null);
  assert.ok(validateEmlFileMetadata({ name: "message.exe", type: "text/plain", size: 12 }));
  assert.ok(validateEmlFileMetadata({ name: "message.eml", type: "application/pdf", size: 12 }));
  assert.ok(validateEmlFileMetadata({ name: "message.eml", type: "text/plain", size: MAX_EML_BYTES + 1 }));
  assert.throws(() => parseEml("x".repeat(MAX_EML_BYTES + 1)), /2 MB/);
});

test("malformed and incomplete EML headers remain safely parseable", () => {
  const parsed = parseEml("Subject: partial\r\n\r\nOnly body");
  assert.equal(parsed.input.subject, "partial");
  assert.equal(parsed.input.body, "Only body");
});
