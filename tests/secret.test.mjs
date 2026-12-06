import test from "node:test";
import assert from "node:assert/strict";
import { resolveSecret, weakSecretReason } from "../src/lib/secret.ts";

const GOOD = "9f2c1d7e5b8a43c6a0e1f7d2b9c4a8e6d3f5b1a7c9e2d4f6a8b0c2e4d6f8a1b3";
const PLACEHOLDER = "change-me-to-a-long-random-string";

test("weakSecretReason flags short and placeholder secrets, and accepts a random one", () => {
  assert.ok(weakSecretReason("short"));
  assert.ok(weakSecretReason(PLACEHOLDER));
  assert.ok(weakSecretReason("my-example-secret-value-abcdefghijklmnop"));
  assert.equal(weakSecretReason(GOOD), null);
});

test("production: missing, short or placeholder secrets are refused", () => {
  assert.throws(() => resolveSecret(undefined, "production"), /not set/);
  assert.throws(() => resolveSecret("", "production"), /not set/);
  assert.throws(() => resolveSecret("short", "production"), /not safe/);
  assert.throws(() => resolveSecret(PLACEHOLDER, "production"), /not safe/);
});

test("production: a strong secret is used as is, with no warning", () => {
  assert.deepEqual(resolveSecret(GOOD, "production"), { secret: GOOD });
});

test("development: missing secret falls back with a warning", () => {
  const r = resolveSecret(undefined, "development");
  assert.ok(r.secret.length >= 32);
  assert.match(r.warning, /not set/);
});

test("development: a weak secret still works but warns; a strong one does not warn", () => {
  const w = resolveSecret(PLACEHOLDER, "development");
  assert.equal(w.secret, PLACEHOLDER);
  assert.match(w.warning, /weak/);
  assert.equal(resolveSecret(GOOD, "development").warning, undefined);
  assert.equal(resolveSecret(GOOD, undefined).warning, undefined);
});
