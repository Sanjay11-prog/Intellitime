import test from "node:test";
import assert from "node:assert/strict";
import { splitTasks } from "../src/lib/schedule.ts";

const task = (o = {}) => ({
  id: 7, user_id: 1, title: "Essay", notes: "", priority: 1, due_date: "2026-12-10",
  est_minutes: null, status: "todo", created_at: "2026-12-01 00:00:00", completed_at: null, ...o,
});

test("splitTasks: short, exact-limit and no-estimate tasks stay whole", () => {
  const a = task({ est_minutes: 30 }), b = task({ id: 8, est_minutes: 90 }), c = task({ id: 9 });
  assert.deepEqual(splitTasks([a, b, c]), [a, b, c]);
});

test("splitTasks: 200 minutes becomes 3 parts that add up", () => {
  const r = splitTasks([task({ est_minutes: 200 })]);
  assert.deepEqual(r.map((x) => x.est_minutes), [66, 67, 67]);
  assert.equal(r.reduce((s, x) => s + x.est_minutes, 0), 200);
  assert.equal(r[0].title, "Essay (Part 1 of 3)");
  assert.ok(r.every((x) => x.parentId === 7 && x.priority === 1 && x.due_date === "2026-12-10"));
});

test("splitTasks: every part is at most the limit and ids are unique", () => {
  const r = splitTasks([task({ est_minutes: 91 }), task({ id: 8, est_minutes: 500 })]);
  assert.ok(r.every((x) => x.est_minutes <= 90));
  assert.equal(new Set(r.map((x) => x.id)).size, r.length);
});

test("splitTasks: done tasks are never split", () => {
  const d = task({ est_minutes: 300, status: "done" });
  assert.deepEqual(splitTasks([d]), [d]);
});

test("splitTasks: a custom limit works", () => {
  assert.deepEqual(splitTasks([task({ est_minutes: 100 })], 60).map((x) => x.est_minutes), [50, 50]);
});