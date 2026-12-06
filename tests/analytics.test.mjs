import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays, daysBetween, isValidTimezone, localDateFromUtcStamp, todayIn, resolveRange, analyze, MAX_CUSTOM_DAYS,
} from "../src/lib/analytics.ts";

const TODAY = "2026-12-06";
const KOL = "Asia/Kolkata";

// ---------- date helpers ----------
test("addDays crosses month, year and leap-day boundaries", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-01-01", -1), "2025-12-31");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2027-02-28", 1), "2027-03-01");
});

test("daysBetween is a signed day count", () => {
  assert.equal(daysBetween("2026-12-06", "2026-12-01"), 5);
  assert.equal(daysBetween("2026-12-01", "2026-12-06"), -5);
  assert.equal(daysBetween("2027-01-01", "2026-12-31"), 1);
});

test("isValidTimezone", () => {
  assert.equal(isValidTimezone("Asia/Kolkata"), true);
  assert.equal(isValidTimezone("Europe/London"), true);
  assert.equal(isValidTimezone("Not/AZone"), false);
  assert.equal(isValidTimezone(""), false);
});

// ---------- time zone conversion ----------
test("localDateFromUtcStamp: Asia/Kolkata midnight boundary (UTC+5:30)", () => {
  assert.equal(localDateFromUtcStamp("2026-12-05 18:29:59", KOL), "2026-12-05");
  assert.equal(localDateFromUtcStamp("2026-12-05 18:30:00", KOL), "2026-12-06");
  assert.equal(localDateFromUtcStamp("2026-12-05 19:00:00", KOL), "2026-12-06");
});

test("localDateFromUtcStamp: other zones", () => {
  assert.equal(localDateFromUtcStamp("2026-12-05 19:00:00", "Europe/London"), "2026-12-05");
  assert.equal(localDateFromUtcStamp("2026-12-06 03:00:00", "America/New_York"), "2026-12-05"); // 22:00 EST
  assert.equal(localDateFromUtcStamp("2026-12-05 16:00:00", "Pacific/Auckland"), "2026-12-06"); // 05:00 NZDT
});

test("localDateFromUtcStamp: US daylight-saving change (2026-03-08, clocks jump 02:00 -> 03:00 EST)", () => {
  // 04:59 UTC = 23:59 EST on the 7th; 05:00 UTC = 00:00 EST on the 8th; 07:00 UTC = 03:00 EDT on the 8th
  assert.equal(localDateFromUtcStamp("2026-03-08 04:59:59", "America/New_York"), "2026-03-07");
  assert.equal(localDateFromUtcStamp("2026-03-08 05:00:00", "America/New_York"), "2026-03-08");
  assert.equal(localDateFromUtcStamp("2026-03-08 07:00:00", "America/New_York"), "2026-03-08");
  // After the change the offset is -4: 03:59 UTC on the 9th = 23:59 EDT on the 8th; 04:00 UTC = 00:00 EDT on the 9th
  assert.equal(localDateFromUtcStamp("2026-03-09 03:59:59", "America/New_York"), "2026-03-08");
  assert.equal(localDateFromUtcStamp("2026-03-09 04:00:00", "America/New_York"), "2026-03-09");
});

test("localDateFromUtcStamp: end of DST (2026-11-01) day boundary", () => {
  // Before the change offset is -4 (EDT): 04:00 UTC = 00:00 on Nov 1.
  assert.equal(localDateFromUtcStamp("2026-11-01 03:59:59", "America/New_York"), "2026-10-31");
  assert.equal(localDateFromUtcStamp("2026-11-01 04:00:00", "America/New_York"), "2026-11-01");
  // After the change offset is -5 (EST): 04:59 UTC on Nov 2 is still Nov 1; 05:00 UTC is Nov 2.
  assert.equal(localDateFromUtcStamp("2026-11-02 04:59:59", "America/New_York"), "2026-11-01");
  assert.equal(localDateFromUtcStamp("2026-11-02 05:00:00", "America/New_York"), "2026-11-02");
});

test("localDateFromUtcStamp: accepts 'T' separator, rejects bad input, ignores invalid zone", () => {
  assert.equal(localDateFromUtcStamp("2026-12-05T19:00:00", KOL), "2026-12-06");
  assert.equal(localDateFromUtcStamp(null, KOL), null);
  assert.equal(localDateFromUtcStamp("", KOL), null);
  assert.equal(localDateFromUtcStamp("not a date", KOL), null);
  assert.equal(localDateFromUtcStamp("2026-13-45 00:00:00", KOL), null);
  // invalid zone falls back to the server zone instead of throwing
  assert.match(localDateFromUtcStamp("2026-12-05 19:00:00", "Not/AZone"), /^\d{4}-\d{2}-\d{2}$/);
});

test("todayIn uses the given zone", () => {
  const now = new Date("2026-12-05T19:00:00Z");
  assert.equal(todayIn(KOL, now), "2026-12-06");
  assert.equal(todayIn("Europe/London", now), "2026-12-05");
  assert.equal(todayIn("America/New_York", now), "2026-12-05");
});

// ---------- ranges ----------
test("resolveRange: presets", () => {
  let r = resolveRange({ range: "today" }, TODAY);
  assert.deepEqual([r.key, r.from, r.to, r.days], ["today", TODAY, TODAY, 1]);
  r = resolveRange({ range: "7d" }, TODAY);
  assert.deepEqual([r.from, r.to, r.days], ["2026-11-30", TODAY, 7]);
  r = resolveRange({ range: "30d" }, TODAY);
  assert.deepEqual([r.from, r.to, r.days], ["2026-11-07", TODAY, 30]);
  r = resolveRange({ range: "month" }, TODAY);
  assert.deepEqual([r.from, r.to, r.days], ["2026-12-01", TODAY, 6]);
  assert.equal(r.notice, undefined);
});

test("resolveRange: no/unknown range defaults to last 7 days", () => {
  assert.equal(resolveRange({}, TODAY).key, "7d");
  assert.equal(resolveRange({ range: "zzz" }, TODAY).key, "7d");
});

test("resolveRange: valid custom range, including exactly 90 days", () => {
  const ok = resolveRange({ range: "custom", from: "2026-12-01", to: "2026-12-05" }, TODAY);
  assert.deepEqual([ok.key, ok.days, ok.notice], ["custom", 5, undefined]);
  const from90 = addDays(TODAY, -(MAX_CUSTOM_DAYS - 1));
  const r90 = resolveRange({ range: "custom", from: from90, to: TODAY }, TODAY);
  assert.deepEqual([r90.key, r90.days], ["custom", 90]);
  assert.equal(resolveRange({ range: "custom", from: TODAY, to: TODAY }, TODAY).days, 1);
});

test("resolveRange: invalid custom ranges fall back to 7 days WITH a notice", () => {
  const from91 = addDays(TODAY, -MAX_CUSTOM_DAYS);
  const bad = [
    { from: from91, to: TODAY },          // 91 days
    { from: TODAY, to: "2026-12-07" },    // future
    { from: "2026-12-06", to: "2026-12-01" }, // reversed
    { from: "2026-02-31", to: "2026-03-05" }, // impossible date
    { from: "abc", to: "def" },
    {},
  ];
  for (const b of bad) {
    const r = resolveRange({ range: "custom", ...b }, TODAY);
    assert.equal(r.key, "7d", JSON.stringify(b));
    assert.ok(r.notice, JSON.stringify(b));
  }
});

// ---------- analyze ----------
let eid = 0;
const ev = (task_id, type, at, o = {}) => ({
  id: ++eid, task_id, type, at, priority: 2, due_date: null, est_minutes: null, ...o,
});
const tk = (id, o = {}) => ({
  id, user_id: 1, title: `task${id}`, notes: "", priority: 2, due_date: null, est_minutes: null,
  status: "todo", created_at: "2026-12-01 00:00:00", completed_at: null, ...o,
});
const run = (tasks, events, range = "today", tz = KOL, today = TODAY) =>
  analyze(tasks, events, resolveRange({ range }, today), today, 30, tz);

test("analyze: empty data gives zeros and no completion percentage", () => {
  const a = run([], []);
  assert.deepEqual(a.snapshot, { total: 0, open: 0, done: 0, completionPct: null, overdue: 0 });
  assert.equal(a.period.completed, 0);
  assert.equal(a.daily.length, 1);
});

test("analyze: snapshot counts come from current task state", () => {
  const tasks = [
    tk(1, { status: "done" }),
    tk(2, { due_date: "2026-12-05" }),   // overdue
    tk(3, { due_date: TODAY }),          // due today: NOT overdue
    tk(4),
  ];
  const a = run(tasks, []);
  assert.deepEqual(a.snapshot, { total: 4, open: 3, done: 1, completionPct: 25, overdue: 1 });
  assert.equal(a.overdueTasks[0].id, 2);
  assert.equal(a.overdueTasks[0].daysOverdue, 1);
});

test("analyze: period counts created and completed from events in the user's zone", () => {
  // 19:00 UTC on Dec 5 is already Dec 6 in Kolkata, so it counts for 'today' there but not in London
  const events = [ev(1, "created", "2026-12-05 19:00:00"), ev(1, "completed", "2026-12-05 19:30:00")];
  const kol = run([tk(1, { status: "done" })], events, "today", KOL);
  assert.deepEqual([kol.period.created, kol.period.completed], [1, 1]);
  const lon = run([tk(1, { status: "done" })], events, "today", "Europe/London");
  assert.deepEqual([lon.period.created, lon.period.completed], [0, 0]);
});

test("analyze: events outside the range are ignored", () => {
  const events = [ev(1, "created", "2026-12-01 10:00:00"), ev(1, "completed", "2026-12-02 10:00:00")];
  const a = run([tk(1, { status: "done" })], events, "today");
  assert.deepEqual([a.period.created, a.period.completed], [0, 0]);
  const w = run([tk(1, { status: "done" })], events, "7d");
  assert.deepEqual([w.period.created, w.period.completed], [1, 1]);
});

test("analyze: a completion that was undone does not count", () => {
  const events = [ev(1, "completed", "2026-12-06 04:00:00"), ev(1, "reopened", "2026-12-06 05:00:00")];
  assert.equal(run([tk(1)], events).period.completed, 0);
});

test("analyze: complete -> reopen -> complete counts exactly once", () => {
  const events = [
    ev(1, "completed", "2026-12-06 02:00:00"),
    ev(1, "reopened", "2026-12-06 03:00:00"),
    ev(1, "completed", "2026-12-06 04:00:00"),
  ];
  assert.equal(run([tk(1, { status: "done" })], events).period.completed, 1);
});

test("analyze: a task completed and later deleted still counts as completed", () => {
  const events = [ev(1, "completed", "2026-12-06 04:00:00"), ev(1, "deleted", "2026-12-06 05:00:00")];
  assert.equal(run([], events).period.completed, 1);
});

test("analyze: on-time vs late vs no deadline uses the user's local completion date", () => {
  const events = [
    ev(1, "completed", "2026-12-06 04:00:00", { due_date: "2026-12-06" }), // Dec 6 local, due Dec 6 -> on time
    ev(2, "completed", "2026-12-06 04:00:00", { due_date: "2026-12-05" }), // late
    ev(3, "completed", "2026-12-06 04:00:00"),                              // no deadline
    // 19:00 UTC Dec 5 = Dec 6 in Kolkata: due Dec 5 -> late there
    ev(4, "completed", "2026-12-05 19:00:00", { due_date: "2026-12-05" }),
  ];
  const a = run([], events, "7d", KOL);
  assert.deepEqual([a.period.onTime, a.period.late, a.period.noDeadline, a.period.completed], [1, 2, 1, 4]);
  // Same event in London is Dec 5, due Dec 5 -> on time
  const b = run([], [events[3]], "7d", "Europe/London");
  assert.deepEqual([b.period.onTime, b.period.late], [1, 0]);
});

test("analyze: estimated effort counts only completions, never mixed with actual time", () => {
  const events = [
    ev(1, "completed", "2026-12-06 04:00:00", { est_minutes: 45 }),
    ev(2, "completed", "2026-12-06 04:10:00", { est_minutes: 15 }),
    ev(3, "completed", "2026-12-06 04:20:00"),
  ];
  const a = run([], events);
  assert.equal(a.period.estMinutesCompleted, 60);
  assert.equal(a.period.completedWithoutEstimate, 1);
});

test("analyze: daily buckets line up with the range and add up to the totals", () => {
  const events = [
    ev(1, "created", "2026-12-04 10:00:00"), ev(2, "created", "2026-12-04 11:00:00"),
    ev(1, "completed", "2026-12-05 10:00:00"), ev(2, "completed", "2026-12-06 04:00:00"),
  ];
  const a = run([], events, "7d");
  assert.equal(a.daily.length, 7);
  assert.equal(a.daily[0].date, "2026-11-30");
  assert.equal(a.daily[6].date, TODAY);
  assert.equal(a.daily.reduce((s, d) => s + d.created, 0), a.period.created);
  assert.equal(a.daily.reduce((s, d) => s + d.completed, 0), a.period.completed);
  assert.equal(a.daily.find((d) => d.date === "2026-12-04").created, 2);
});

test("analyze: each completion is counted once, even across priorities", () => {
  const events = [
    ev(1, "completed", "2026-12-06 04:00:00", { priority: 1 }),
    ev(2, "completed", "2026-12-06 04:00:00", { priority: 3 }),
  ];
  const a = run([], events);
  assert.equal(a.period.completed, 2);
  assert.equal(a.byPriority.reduce((s, r) => s + r.completedInRange, 0), 2);
});

test("analyze: byPriority splits open, done and overdue", () => {
  const tasks = [
    tk(1, { priority: 1, due_date: "2026-12-01" }),
    tk(2, { priority: 1, status: "done" }),
    tk(3, { priority: 3 }),
  ];
  const a = run(tasks, []);
  assert.deepEqual(a.byPriority.map((r) => [r.priority, r.open, r.done, r.overdue]), [[1, 1, 1, 1], [2, 0, 0, 0], [3, 1, 0, 0]]);
});

test("analyze: 'due in range' is task state (current tasks), not history", () => {
  const tasks = [
    tk(1, { due_date: "2026-12-05", status: "done" }),
    tk(2, { due_date: "2026-12-04" }),         // open and past due
    tk(3, { due_date: "2026-12-20" }),         // outside range
  ];
  const a = run(tasks, [], "7d");
  assert.deepEqual([a.period.dueInRange, a.period.dueDone, a.period.dueMissed], [2, 1, 1]);
});

test("analyze: insights mention overdue work and missing estimates", () => {
  const a = run([tk(1, { due_date: "2026-12-01", priority: 1 }), tk(2)], []);
  assert.ok(a.insights.some((s) => s.includes("1 overdue task")));
  assert.ok(a.insights.some((s) => s.includes("no time estimate")));
  assert.ok(a.insights.some((s) => s === "No tasks were completed in this period."));
});
