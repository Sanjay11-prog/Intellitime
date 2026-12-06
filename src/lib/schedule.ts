import type { Task } from "./db";
import type { Block, Plan } from "./planner";

export type Risk = { task: Task; level: "overdue" | "today" | "tomorrow"; message: string };

const RANK = { overdue: 0, today: 1, tomorrow: 2 } as const;

function dayDiff(a: string, b: string) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
}

// Looks only at tasks that did not fit in the plan. Pure function: no database, no clock.
export function deadlineRisks(overflow: Plan["overflow"], today: string): Risk[] {
  const out: Risk[] = [];
  for (const { task } of overflow) {
    if (!task.due_date) continue;
    const d = dayDiff(task.due_date, today);
    if (d < 0) out.push({ task, level: "overdue", message: `Overdue by ${-d} day${-d === 1 ? "" : "s"} and does not fit today` });
    else if (d === 0) out.push({ task, level: "today", message: "Due today but does not fit in this window" });
    else if (d === 1) out.push({ task, level: "tomorrow", message: "Due tomorrow and does not fit today" });
  }
  return out.sort((x, y) => RANK[x.level] - RANK[y.level] || x.task.id - y.task.id);
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

type Win = { today: string; startMin: number; availableMinutes: number };
export type PlanFn = (tasks: Task[], o: Win) => Plan;
export type ForecastDay = { date: string; blocks: Block[]; usedMinutes: number; availableMinutes: number };
export type Miss = { task: Task; scheduledFor: string | null; message: string };
export type Forecast = { days: ForecastDay[]; unplaced: Task[]; misses: Miss[] };

export const FORECAST_DAYS = 7;
const LATER_START = 540; // later days start at 09:00

// Runs the day planner for each of the next 7 days. Pure: the planner is passed in.
export function forecast(tasks: Task[], o: Win & { laterMinutes?: number }, plan: PlanFn): Forecast {
  let left = tasks.filter((t) => t.status === "todo");
  const days: ForecastDay[] = [];
  const misses: Miss[] = [];
  for (let i = 0; i < FORECAST_DAYS; i++) {
    const date = addDays(o.today, i);
    const startMin = i === 0 ? o.startMin : LATER_START;
    const avail = i === 0 ? o.availableMinutes : Math.min(o.laterMinutes ?? o.availableMinutes, 1440 - LATER_START);
    const p = plan(left, { today: date, startMin, availableMinutes: avail });
    days.push({ date, blocks: p.blocks, usedMinutes: p.usedMinutes, availableMinutes: p.availableMinutes });
    for (const b of p.blocks) {
      const due = b.task.due_date;
      if (i > 0 && due && date > due) misses.push({ task: b.task, scheduledFor: date, message: `Planned for ${date}, after its deadline (${due})` });
    }
    const placed = new Set(p.blocks.map((b) => b.task.id));
    left = left.filter((t) => !placed.has(t.id));
  }
  const last = days[days.length - 1].date;
  for (const t of left) {
    if (t.due_date && t.due_date <= last) misses.push({ task: t, scheduledFor: null, message: `Does not fit in the next ${FORECAST_DAYS} days (due ${t.due_date})` });
  }
  misses.sort((a, b) => (a.task.due_date ?? "").localeCompare(b.task.due_date ?? "") || a.task.id - b.task.id);
  return { days, unplaced: left, misses };
}

export type SplitTask = Task & { parentId?: number };

// Cuts tasks longer than maxBlock into parts (smaller parts first). Pure function.
export function splitTasks(tasks: Task[], maxBlock = 90): SplitTask[] {
  const cap = Math.max(15, Math.floor(maxBlock));
  const out: SplitTask[] = [];
  for (const t of tasks) {
    const total = t.est_minutes ?? 0;
    if (t.status !== "todo" || total <= cap) { out.push(t); continue; }
    const n = Math.ceil(total / cap);
    const base = Math.floor(total / n);
    const extra = total - base * n;
    for (let k = 1; k <= n; k++) {
      const title = `${t.title} (Part ${k} of ${n})`;
      out.push({ ...t, id: t.id + k * 1e9, parentId: t.id, title, est_minutes: base + (k > n - extra ? 1 : 0) });
    }
  }
  return out;
}

export type Facts = { available: number; planned: number; free: number; fit: number; notFit: number; risks: Risk[] };

// All numbers the AI Coach is told. The app calculates them; the AI only explains them.
export function planFacts(plan: Plan, today: string): Facts {
  return {
    available: plan.availableMinutes,
    planned: plan.usedMinutes,
    free: Math.max(0, plan.availableMinutes - plan.usedMinutes),
    fit: plan.blocks.length,
    notFit: plan.overflow.length,
    risks: deadlineRisks(plan.overflow, today),
  };
}