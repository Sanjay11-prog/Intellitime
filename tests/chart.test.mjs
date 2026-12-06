import test from "node:test";
import assert from "node:assert/strict";
import { formatShortDate, groupDaily, niceScale, pickLabelIndexes, DAILY_MAX_DAYS } from "../src/lib/chart.ts";

const mkDays = (n, start = "2026-09-08") => {
  const base = Date.UTC(+start.slice(0, 4), +start.slice(5, 7) - 1, +start.slice(8, 10));
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(base + i * 86400000);
    const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    return { date, created: i % 3, completed: i % 4 };
  });
};
const sum = (arr, k) => arr.reduce((s, x) => s + x[k], 0);

test("formatShortDate gives 'D Mon' and leaves bad input alone", () => {
  assert.equal(formatShortDate("2026-12-06"), "6 Dec");
  assert.equal(formatShortDate("2026-01-31"), "31 Jan");
  assert.equal(formatShortDate("nope"), "nope");
  assert.equal(formatShortDate("2026-13-01"), "2026-13-01");
});

test("groupDaily: up to 31 days stays one bucket per day", () => {
  for (const n of [1, 7, 30, DAILY_MAX_DAYS]) {
    const days = mkDays(n);
    const b = groupDaily(days);
    assert.equal(b.length, n);
    assert.equal(b[0].from, b[0].to);
    assert.deepEqual(b.map((x) => x.from), days.map((d) => d.date));
  }
});

test("groupDaily: 32 to 90 days is grouped by week with identical totals", () => {
  for (const n of [32, 45, 89, 90]) {
    const days = mkDays(n);
    const b = groupDaily(days);
    assert.equal(b.length, Math.ceil(n / 7), `n=${n}`);
    assert.equal(sum(b, "created"), sum(days, "created"), `created n=${n}`);
    assert.equal(sum(b, "completed"), sum(days, "completed"), `completed n=${n}`);
    assert.equal(b[0].from, days[0].date);
    assert.equal(b[b.length - 1].to, days[n - 1].date);
  }
});

test("groupDaily: weeks are 7 days, the last may be shorter, and none overlap", () => {
  const days = mkDays(90);
  const b = groupDaily(days);
  assert.equal(b.length, 13);
  assert.equal(b[0].to, days[6].date);
  assert.equal(b[1].from, days[7].date);
  assert.equal(b[12].from, days[84].date);
  assert.equal(b[12].to, days[89].date);
});

test("groupDaily: empty input gives no buckets", () => {
  assert.deepEqual(groupDaily([]), []);
});

test("niceScale: whole-number axes that start at 0 and cover the data", () => {
  assert.deepEqual(niceScale(0), { max: 1, ticks: [0, 1] });
  assert.deepEqual(niceScale(1), { max: 1, ticks: [0, 1] });
  assert.deepEqual(niceScale(3), { max: 3, ticks: [0, 1, 2, 3] });
  assert.deepEqual(niceScale(4), { max: 4, ticks: [0, 1, 2, 3, 4] });
  assert.deepEqual(niceScale(5), { max: 6, ticks: [0, 2, 4, 6] });
  assert.deepEqual(niceScale(9), { max: 10, ticks: [0, 5, 10] });
  assert.deepEqual(niceScale(23), { max: 30, ticks: [0, 10, 20, 30] });
});

test("niceScale: max always covers the value, ticks are increasing integers, at most 5 ticks", () => {
  for (let v = 0; v <= 2000; v++) {
    const s = niceScale(v);
    assert.ok(s.max >= v, `v=${v}`);
    assert.ok(s.ticks.length <= 5, `v=${v}`);
    assert.equal(s.ticks[0], 0);
    assert.equal(s.ticks[s.ticks.length - 1], s.max);
    for (let i = 1; i < s.ticks.length; i++) assert.ok(Number.isInteger(s.ticks[i]) && s.ticks[i] > s.ticks[i - 1]);
  }
  assert.deepEqual(niceScale(NaN), { max: 1, ticks: [0, 1] });
});

test("pickLabelIndexes: shows everything when it fits, else first and last with spacing", () => {
  assert.deepEqual(pickLabelIndexes(0, 6), []);
  assert.deepEqual(pickLabelIndexes(1, 6), [0]);
  assert.deepEqual(pickLabelIndexes(5, 6), [0, 1, 2, 3, 4]);
  for (const count of [7, 13, 30, 31, 90]) {
    for (const max of [3, 4, 6, 8]) {
      const p = pickLabelIndexes(count, max);
      assert.equal(p[0], 0, `count=${count} max=${max}`);
      assert.equal(p[p.length - 1], count - 1, `count=${count} max=${max}`);
      assert.ok(p.length <= max, `count=${count} max=${max} got ${p.length}`);
      for (let i = 1; i < p.length; i++) assert.ok(p[i] > p[i - 1]);
    }
  }
});