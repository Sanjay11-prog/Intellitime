import test from "node:test";
import assert from "node:assert/strict";
import { todayStr } from "../src/lib/dates.ts";

// todayStr uses the machine's local time (server time). It is NOT the user's time zone.
test("todayStr formats local date as YYYY-MM-DD with zero padding", () => {
  assert.equal(todayStr(new Date(2026, 0, 5, 12, 0, 0)), "2026-01-05");
  assert.equal(todayStr(new Date(2026, 11, 6, 23, 59, 59)), "2026-12-06");
  assert.equal(todayStr(new Date(2026, 11, 6, 0, 0, 0)), "2026-12-06");
});
