import test from "node:test";
import assert from "node:assert/strict";
import { score, buildPlan, parseWindow, DEFAULT_MIN } from "../src/lib/planner.ts";

let n = 0;
const task = (o = {}) => ({
  id: ++n, user_id: 1, title: `t${n}`, notes: "", priority: 2, due_date: null,
  est_minutes: null, status: "todo", created_at: "2026-12-01 00:00:00", completed_at: null, ...o,
});
const TODAY = "2026-12-06";

test("score: overdue outranks due today, which outranks due soon, which outranks no deadline", () => {
  const overdue = score(task({ due_date: "2026-12-05" }), TODAY).s;
  const today = score(task({ due_date: TODAY }), TODAY).s;
  const soon = score(task({ due_date: "2026-12-08" }), TODAY).s;
  const week = score(task({ due_date: "2026-12-12" }), TODAY).s;
  const none = score(task(), TODAY).s;
  assert.ok(overdue > today && today > soon && soon > week && week > none);
});

test("score: reasons are human-readable", () => {
  assert.equal(score(task({ due_date: TODAY }), TODAY).reason, "Due today");
  assert.equal(score(task({ due_date: "2026-12-05" }), TODAY).reason, "Overdue by 1 day");
  assert.equal(score(task({ due_date: "2026-12-03" }), TODAY).reason, "Overdue by 3 days");
  assert.equal(score(task({ due_date: "2026-12-07" }), TODAY).reason, "Due in 1 day");
  assert.equal(score(task({ priority: 1 }), TODAY).reason, "No deadline · high priority");
});

test("score: higher priority wins when deadlines are equal", () => {
  const hi = score(task({ priority: 1, due_date: TODAY }), TODAY).s;
  const lo = score(task({ priority: 3, due_date: TODAY }), TODAY).s;
  assert.ok(hi > lo);
});

test("buildPlan: schedules by score, adds 5-minute breaks, sends what does not fit to overflow", () => {
  const a = task({ priority: 1, due_date: TODAY, est_minutes: 60 });
  const b = task({ priority: 2, est_minutes: 30 });
  const c = task({ priority: 3, est_minutes: 200 });
  const plan = buildPlan([c, b, a], { today: TODAY, startMin: 540, availableMinutes: 240 });
  assert.deepEqual(plan.blocks.map((x) => [x.task.id, x.start, x.end]), [
    [a.id, "09:00", "10:00"],
    [b.id, "10:05", "10:35"],
  ]);
  assert.deepEqual(plan.overflow.map((x) => x.task.id), [c.id]);
  assert.equal(plan.usedMinutes, 95);
  assert.equal(plan.availableMinutes, 240);
});

test("buildPlan: task without estimate counts as DEFAULT_MIN", () => {
  const plan = buildPlan([task()], { today: TODAY, startMin: 540, availableMinutes: 120 });
  assert.equal(DEFAULT_MIN, 30);
  assert.equal(plan.blocks[0].end, "09:30");
  assert.equal(plan.usedMinutes, 30);
});

test("buildPlan: ignores done tasks and never exceeds available time", () => {
  const done = task({ status: "done" });
  const big = task({ est_minutes: 90 });
  const plan = buildPlan([done, big], { today: TODAY, startMin: 540, availableMinutes: 60 });
  assert.equal(plan.blocks.length, 0);
  assert.deepEqual(plan.overflow.map((x) => x.task.id), [big.id]);
  assert.ok(plan.usedMinutes <= plan.availableMinutes);
});

test("buildPlan: a task that exactly fills the window fits", () => {
  const plan = buildPlan([task({ est_minutes: 60 })], { today: TODAY, startMin: 540, availableMinutes: 60 });
  assert.equal(plan.blocks.length, 1);
  assert.equal(plan.blocks[0].end, "10:00");
});

test("buildPlan: empty list gives an empty plan", () => {
  const plan = buildPlan([], { today: TODAY, startMin: 540, availableMinutes: 240 });
  assert.deepEqual([plan.blocks.length, plan.overflow.length, plan.usedMinutes], [0, 0, 0]);
});

test("parseWindow: valid input is used", () => {
  const w = parseWindow("14:30", "3");
  assert.deepEqual([w.startMin, w.startStr, w.hours, w.availableMinutes], [870, "14:30", 3, 180]);
});

test("parseWindow: invalid input falls back safely", () => {
  const now = new Date(2026, 11, 6, 10, 7);
  const w = parseWindow("25:99", "banana", now);
  assert.equal(w.hours, 4);
  assert.equal(w.startStr, "10:15"); // next quarter hour
  assert.equal(parseWindow("garbage", "0", now).hours, 4);
  assert.equal(parseWindow(undefined, "13", now).hours, 4);
});

test("parseWindow: default start before 06:00 or after 21:00 becomes 09:00", () => {
  assert.equal(parseWindow(undefined, 4, new Date(2026, 11, 6, 3, 0)).startStr, "09:00");
  assert.equal(parseWindow(undefined, 4, new Date(2026, 11, 6, 22, 0)).startStr, "09:00");
});

test("parseWindow: window is clipped at midnight", () => {
  assert.equal(parseWindow("23:00", "4").availableMinutes, 60);
});

test("parseWindow: default start uses the USER's zone, not the server's", () => {
  const now = new Date("2026-12-06T05:00:00Z");
  assert.equal(parseWindow(undefined, 4, now, "Asia/Kolkata").startStr, "10:30");      // 10:30 local
  assert.equal(parseWindow(undefined, 4, now, "Pacific/Auckland").startStr, "18:00");  // 18:00 local
  assert.equal(parseWindow(undefined, 4, now, "Europe/London").startStr, "09:00");     // 05:00 is before 06:00
  assert.equal(parseWindow(undefined, 4, now, "America/New_York").startStr, "09:00");  // 00:00 is before 06:00
});

test("parseWindow: an invalid zone falls back to server time instead of throwing", () => {
  const now = new Date(2026, 11, 6, 10, 7);
  assert.equal(parseWindow(undefined, 4, now, "Not/AZone").startStr, "10:15");
  assert.equal(parseWindow(undefined, 4, now, null).startStr, "10:15");
});

test("parseWindow: an explicit start time always wins over the zone", () => {
  assert.equal(parseWindow("14:30", 2, new Date("2026-12-06T05:00:00Z"), "Asia/Kolkata").startStr, "14:30");
});
