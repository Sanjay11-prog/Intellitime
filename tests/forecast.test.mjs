import test from "node:test";
import assert from "node:assert/strict";
import { addDays, forecast } from "../src/lib/schedule.ts";
import { buildPlan } from "../src/lib/planner.ts";

let n = 500;
const task = (o = {}) => ({
  id: ++n, user_id: 1, title: `t${n}`, notes: "", priority: 2, due_date: null,
  est_minutes: null, status: "todo", created_at: "2026-12-01 00:00:00", completed_at: null, ...o,
});
const TODAY = "2026-12-06";
const W = { today: TODAY, startMin: 540, availableMinutes: 100 };
const run = (ts, o = W) => forecast(ts, o, buildPlan);

test("addDays: month, year and leap-day boundaries", () => {
  assert.equal(addDays("2026-12-30", 5), "2027-01-04");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays(TODAY, 0), TODAY);
});

test("forecast: no tasks gives 7 empty days", () => {
  const f = run([]);
  assert.equal(f.days.length, 7);
  assert.ok(f.days.every((d) => d.blocks.length === 0));
  assert.deepEqual(f.unplaced, []);
  assert.deepEqual(f.misses, []);
});

test("forecast: dates cross a month and year boundary", () => {
  const f = run([], { ...W, today: "2026-12-29" });
  assert.deepEqual(f.days.map((d) => d.date), ["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04"]);
});

test("forecast: tasks spill onto later days and are never repeated", () => {
  const a = task({ est_minutes: 60 }), b = task({ est_minutes: 60 }), c = task({ est_minutes: 60 });
  const f = run([c, a, b]);
  assert.deepEqual(f.days.slice(0, 4).map((d) => d.blocks.map((x) => x.task.id)), [[a.id], [b.id], [c.id], []]);
  assert.deepEqual(f.unplaced, []);
});

test("forecast: nothing fits means everything is unplaced", () => {
  const big = task({ est_minutes: 200 });
  const f = run([big]);
  assert.ok(f.days.every((d) => d.blocks.length === 0));
  assert.deepEqual(f.unplaced.map((t) => t.id), [big.id]);
});

test("forecast: unplaced task due inside the 7 days is a miss, a far one is not", () => {
  const soon = task({ est_minutes: 200, due_date: "2026-12-08" });
  const far = task({ est_minutes: 200, due_date: "2027-02-01" });
  const f = run([far, soon]);
  assert.deepEqual(f.misses.map((m) => m.task.id), [soon.id]);
  assert.equal(f.misses[0].scheduledFor, null);
  assert.equal(f.unplaced.length, 2);
});

test("forecast: a task planned after its deadline is a miss", () => {
  const a = task({ est_minutes: 60, due_date: TODAY });
  const b = task({ est_minutes: 60, due_date: TODAY });
  const f = run([b, a]);
  assert.deepEqual(f.misses.map((m) => m.task.id), [b.id]);
  assert.equal(f.misses[0].scheduledFor, "2026-12-07");
});

test("forecast: an overdue task placed today is not flagged", () => {
  const a = task({ est_minutes: 60, due_date: "2026-12-01" });
  assert.deepEqual(run([a]).misses, []);
});

test("forecast: done tasks are ignored", () => {
  const f = run([task({ status: "done", est_minutes: 30 })]);
  assert.ok(f.days.every((d) => d.blocks.length === 0));
});

test("forecast: later days start at 09:00 even if today starts late", () => {
  const late = { today: TODAY, startMin: 1200, availableMinutes: 240, laterMinutes: 240 };
  const a = task({ est_minutes: 60 }), b = task({ est_minutes: 60 });
  const f = forecast([a, b], late, buildPlan);
  assert.equal(f.days[0].availableMinutes, 240);
  assert.equal(f.days[1].availableMinutes, 240);
  assert.deepEqual(f.days[0].blocks.map((x) => x.task.id), [a.id, b.id]);
});

test("forecast: later days use the hours chosen, capped at the end of the day", () => {
  const w = { today: TODAY, startMin: 1200, availableMinutes: 60, laterMinutes: 720 };
  const f = forecast([], w, buildPlan);
  assert.equal(f.days[0].availableMinutes, 60);
  assert.equal(f.days[1].availableMinutes, 720);
});

test("forecast: later days start at 09:00", () => {
  const w = { today: TODAY, startMin: 1200, availableMinutes: 240, laterMinutes: 240 };
  const a = task({ est_minutes: 200 }), b = task({ est_minutes: 200 });
  const f = forecast([a, b], w, buildPlan);
  assert.equal(f.days[1].blocks[0].task.id, b.id);
  assert.equal(f.days[1].blocks[0].start, "09:00");
});

test("forecast: later days are capped at the end of the day", () => {
  const w = { today: TODAY, startMin: 1200, availableMinutes: 60, laterMinutes: 1000 };
  const f = forecast([], w, buildPlan);
  assert.equal(f.days[0].availableMinutes, 60);
  assert.equal(f.days[1].availableMinutes, 900);
});