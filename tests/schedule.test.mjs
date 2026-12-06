import test from "node:test";
import assert from "node:assert/strict";
import { deadlineRisks } from "../src/lib/schedule.ts";

let n = 100;
const task = (o = {}) => ({
  id: ++n, user_id: 1, title: `t${n}`, notes: "", priority: 2, due_date: null,
  est_minutes: null, status: "todo", created_at: "2026-12-01 00:00:00", completed_at: null, ...o,
});
const over = (...ts) => ts.map((t) => ({ task: t, reason: "x" }));
const TODAY = "2026-12-06";

test("deadlineRisks: nothing left over means no risks", () => {
  assert.deepEqual(deadlineRisks([], TODAY), []);
});

test("deadlineRisks: tasks without a deadline are never a risk", () => {
  assert.deepEqual(deadlineRisks(over(task()), TODAY), []);
});

test("deadlineRisks: due tomorrow is flagged", () => {
  const r = deadlineRisks(over(task({ due_date: "2026-12-07" })), TODAY);
  assert.deepEqual(r.map((x) => x.level), ["tomorrow"]);
  assert.equal(r[0].message, "Due tomorrow and does not fit today");
});

test("deadlineRisks: due today and overdue are flagged with clear wording", () => {
  const r = deadlineRisks(over(task({ due_date: TODAY }), task({ due_date: "2026-12-04" }), task({ due_date: "2026-12-05" })), TODAY);
  assert.deepEqual(r.map((x) => x.level), ["overdue", "overdue", "today"]);
  assert.equal(r[0].message, "Overdue by 2 days and does not fit today");
  assert.equal(r[1].message, "Overdue by 1 day and does not fit today");
  assert.equal(r[2].message, "Due today but does not fit in this window");
});

test("deadlineRisks: due in 2 or more days is not flagged", () => {
  assert.deepEqual(deadlineRisks(over(task({ due_date: "2026-12-08" }), task({ due_date: "2026-12-30" })), TODAY), []);
});

test("deadlineRisks: sorted overdue, then today, then tomorrow, ties by id", () => {
  const a = task({ due_date: "2026-12-07" });
  const b = task({ due_date: TODAY });
  const c = task({ due_date: "2026-12-01" });
  const d = task({ due_date: "2026-12-07" });
  assert.deepEqual(deadlineRisks(over(d, a, b, c), TODAY).map((x) => x.task.id), [c.id, b.id, a.id, d.id]);
});

test("deadlineRisks: works across a month and year boundary", () => {
  const r = deadlineRisks(over(task({ due_date: "2027-01-01" })), "2026-12-31");
  assert.deepEqual(r.map((x) => x.level), ["tomorrow"]);
});