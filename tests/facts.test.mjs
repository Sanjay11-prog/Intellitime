import test from "node:test";
import assert from "node:assert/strict";
import { planFacts } from "../src/lib/schedule.ts";

let n = 900;
const task = (o = {}) => ({
  id: ++n, user_id: 1, title: `t${n}`, notes: "", priority: 2, due_date: null,
  est_minutes: null, status: "todo", created_at: "2026-12-01 00:00:00", completed_at: null, ...o,
});
const TODAY = "2026-12-06";
const mk = (blocks, overflow, used, avail) => ({
  blocks: blocks.map((t) => ({ task: t, start: "09:00", end: "09:30", reason: "x" })),
  overflow: overflow.map((t) => ({ task: t, reason: "x" })),
  usedMinutes: used, availableMinutes: avail,
});

test("planFacts: empty plan has everything free", () => {
  const f = planFacts(mk([], [], 0, 240), TODAY);
  assert.deepEqual([f.available, f.planned, f.free, f.fit, f.notFit], [240, 0, 240, 0, 0]);
  assert.deepEqual(f.risks, []);
});

test("planFacts: free minutes are calculated (240 - 65 = 175)", () => {
  const f = planFacts(mk([task()], [], 65, 240), TODAY);
  assert.equal(f.free, 175);
  assert.equal(f.fit, 1);
});

test("planFacts: free minutes never go below zero", () => {
  assert.equal(planFacts(mk([], [], 250, 240), TODAY).free, 0);
});

test("planFacts: counts tasks that did not fit and includes deadline risks", () => {
  const late = task({ due_date: "2026-12-07" });
  const f = planFacts(mk([task()], [late, task()], 30, 240), TODAY);
  assert.equal(f.notFit, 2);
  assert.deepEqual(f.risks.map((r) => r.task.id), [late.id]);
});