import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { isRealDate, isUniqueViolation, DUMMY_BCRYPT_HASH } from "../src/lib/validate.ts";

test("isRealDate accepts real dates, including leap day", () => {
  for (const d of ["2026-12-06", "2026-01-01", "2028-02-29", "2026-12-31"]) assert.equal(isRealDate(d), true, d);
});

test("isRealDate rejects impossible dates, bad formats and non-strings", () => {
  for (const d of ["2026-02-31", "2027-02-29", "2026-13-01", "2026-00-10", "2026-04-31", "2026-1-5", "26-01-01", "2026/01/01", "0001-01-01", "", " 2026-01-01", "2026-01-01 ", "2026-01-01T00:00", null, undefined, 20260101, {}])
    assert.equal(isRealDate(d), false, String(d));
});

test("isUniqueViolation recognises a real duplicate-email error from SQLite", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE)");
  db.prepare("INSERT INTO users (email) VALUES (?)").run("a@test.dev");
  let err;
  try { db.prepare("INSERT INTO users (email) VALUES (?)").run("a@test.dev"); } catch (e) { err = e; }
  assert.ok(err, "second insert should fail");
  assert.equal(isUniqueViolation(err), true);
  assert.equal(isUniqueViolation(new Error("something else")), false);
  assert.equal(isUniqueViolation("UNIQUE constraint failed"), false);
  db.close();
});

test("the dummy bcrypt hash is well-formed (60 characters, valid cost and alphabet)", () => {
  assert.equal(DUMMY_BCRYPT_HASH.length, 60);
  assert.match(DUMMY_BCRYPT_HASH, /^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/);
});
