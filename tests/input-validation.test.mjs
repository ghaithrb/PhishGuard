import test from "node:test";
import assert from "node:assert/strict";
import { emailTextSchema, urlSchema } from "../src/lib/validations/analysis.ts";

test("email API accepts bounded input and rejects invalid sender and unexpected fields", () => {
  const valid = emailTextSchema.safeParse({ body: "Please review this message.", sender: "alice@example.com" });
  assert.equal(valid.success, true);
  const invalidSender = emailTextSchema.safeParse({ body: "Message", sender: "not-an-email" });
  assert.equal(invalidSender.success, false);
  const extraKey = emailTextSchema.safeParse({ body: "Message", isAdmin: true });
  assert.equal(extraKey.success, false);
  const tooLong = emailTextSchema.safeParse({ body: "a".repeat(200_001) });
  assert.equal(tooLong.success, false);
});

test("URL API limits input length and accepts an explicit provider consent flag", () => {
  assert.equal(urlSchema.safeParse({ url: "https://example.com", shareWithProviders: true }).success, true);
  assert.equal(urlSchema.safeParse({ url: `https://example.com/${"a".repeat(2050)}` }).success, false);
  assert.equal(urlSchema.safeParse({ url: "https://example.com", admin: true }).success, false);
});
