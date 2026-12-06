import test from "node:test";
import assert from "node:assert/strict";
import { isStorableTimezone, cleanTimezone, listTimezones } from "../src/lib/timezones.ts";

test("isStorableTimezone accepts real IANA names, including legacy aliases browsers may report", () => {
  for (const z of ["Asia/Kolkata", "Asia/Calcutta", "UTC", "Europe/London", "America/New_York", "America/Argentina/Buenos_Aires", "Etc/GMT+5"])
    assert.equal(isStorableTimezone(z), true, z);
});

test("isStorableTimezone rejects offsets, junk, wrong types and over-long text", () => {
  for (const z of ["", "+05:30", "Not/AZone", " Asia/Kolkata", "Asia/Kolkata; DROP TABLE users", "a".repeat(70), "../etc/passwd", null, undefined, 5, {}])
    assert.equal(isStorableTimezone(z), false, String(z));
});

test("cleanTimezone trims and validates form values", () => {
  assert.equal(cleanTimezone("  Asia/Kolkata "), "Asia/Kolkata");
  assert.equal(cleanTimezone("garbage"), null);
  assert.equal(cleanTimezone(null), null);
  assert.equal(cleanTimezone(undefined), null);
});

test("listTimezones is sorted, includes Kolkata and UTC, and every entry is storable", () => {
  const z = listTimezones();
  assert.ok(z.includes("Asia/Kolkata") && z.includes("UTC"));
  assert.deepEqual(z, [...z].sort());
  assert.ok(z.every(isStorableTimezone));
});
