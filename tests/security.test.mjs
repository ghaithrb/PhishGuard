import test from "node:test";
import assert from "node:assert/strict";
import { safeInternalPath } from "../src/lib/security/redirect.ts";

test("authentication redirects accept internal paths only", () => {
  assert.equal(safeInternalPath("/dashboard/history"), "/dashboard/history");
  assert.equal(safeInternalPath("https://evil.example"), "/dashboard");
  assert.equal(safeInternalPath("//evil.example"), "/dashboard");
  assert.equal(safeInternalPath("/\\evil.example"), "/dashboard");
  assert.equal(safeInternalPath("/dashboard\r\nLocation: https://evil.example"), "/dashboard");
});
