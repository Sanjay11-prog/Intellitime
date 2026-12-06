import test from "node:test";
import assert from "node:assert/strict";
import { cleanBreakMinutes } from "../src/lib/breaks.ts";
import { buildPlan } from "../src/lib/planner.ts";

const task = (id, est) => ({ id, user_id: 1, title: "T" + id, notes: null, priority: 2, due_date: null, est_minutes: est, status: "todo" });
const win = { today: "2026-12-07", startMin: 540, availableMinutes: 240 };

test("cleanBreakMinutes accepts whole numbers 0 to 15", () => {
  assert.equal(cleanBreakMinutes(0), 0);
  assert.equal(cleanBreakMinutes(5), 5);
  assert.equal(cleanBreakMinutes(15), 15);
  assert.equal(cleanBreakMinutes("0"), 0);
  assert.equal(cleanBreakMinutes("7"), 7);
  assert.equal(cleanBreakMinutes(" 12 "), 12);
});

test("cleanBreakMinutes rejects invalid values", () => {
  for (const bad of [-1, 16, 100, 2.5, "2.5", "-1", "16", "", " ", "abc", "1e1", null, undefined, NaN, Infinity, {}, []]) {
    assert.equal(cleanBreakMinutes(bad), null, "should reject " + String(bad));
  }
});

test("a 0-minute break puts tasks back to back", () => {
  const p = buildPlan([task(1, 30), task(2, 30)], { ...win, breakMinutes: 0 });
  assert.equal(p.blocks[0].end, p.blocks[1].start);
  assert.equal(p.usedMinutes, 60);
});

test("a 15-minute break leaves a 15-minute gap", () => {
  const p = buildPlan([task(1, 30), task(2, 30)], { ...win, breakMinutes: 15 });
  assert.equal(p.blocks[0].end, "09:30");
  assert.equal(p.blocks[1].start, "09:45");
  assert.equal(p.usedMinutes, 75);
});

test("no break value keeps the old 5-minute default", () => {
  const p = buildPlan([task(1, 30), task(2, 30)], win);
  assert.equal(p.blocks[1].start, "09:35");
  assert.equal(p.usedMinutes, 65);
});

test("an invalid break value falls back to 5 minutes", () => {
  for (const bad of [-1, 16, 2.5, NaN, "9"]) {
    const p = buildPlan([task(1, 30), task(2, 30)], { ...win, breakMinutes: bad });
    assert.equal(p.blocks[1].start, "09:35", "bad value " + String(bad));
  }
});

test("a bigger break can push a task into overflow", () => {
  const tight = { today: "2026-12-07", startMin: 540, availableMinutes: 70 };
  assert.equal(buildPlan([task(1, 30), task(2, 30)], { ...tight, breakMinutes: 5 }).overflow.length, 0);
  assert.equal(buildPlan([task(1, 30), task(2, 30)], { ...tight, breakMinutes: 15 }).overflow.length, 1);
});