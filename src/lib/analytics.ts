import type { Task } from "./db";

// Phase 6A analytics: pure, deterministic calculations over the user's tasks.
// No database access, no AI. Everything here is derived from real task data.

export type RangeKey = "today" | "7d" | "30d" | "month" | "custom";
export type Range = { key: RangeKey; from: string; to: string; label: string; days: number; notice?: string };

export const MAX_CUSTOM_DAYS = 90;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n: number) => String(n).padStart(2, "0");
export const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function parseYmd(s: string): Date | null {
  if (!DATE_RE.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? dt : null;
}

export function addDays(s: string, n: number): string {
  const dt = parseYmd(s);
  if (!dt) return s;
  dt.setUTCDate(dt.getUTCDate() + n);
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function daysBetween(a: string, b: string): number {
  const da = parseYmd(a), db = parseYmd(b);
  if (!da || !db) return 0;
  return Math.round((da.getTime() - db.getTime()) / 86400000);
}

// completed_at / created_at are stored as UTC "YYYY-MM-DD HH:MM:SS".
// Convert to a local calendar date (the server's time zone; per-user time zones come in 6B).
export function localDateFromUtcStamp(s: string | null): string | null {
  if (!s) return null;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})/.exec(s);
  if (!m) return null;
  const dt = new Date(`${m[1]}T${m[2]}Z`);
  if (Number.isNaN(dt.getTime())) return null;
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
}

export function resolveRange(sp: { range?: string; from?: string; to?: string }, today: string): Range {
  const mk = (key: RangeKey, from: string, to: string, label: string, notice?: string): Range => ({
    key, from, to, label, days: daysBetween(to, from) + 1, notice,
  });
  if (sp.range === "today") return mk("today", today, today, "Today");
  if (sp.range === "30d") return mk("30d", addDays(today, -29), today, "Last 30 days");
  if (sp.range === "month") return mk("month", `${today.slice(0, 7)}-01`, today, "This month");
  if (sp.range === "custom") {
    const f = sp.from ?? "", t = sp.to ?? "";
    if (parseYmd(f) && parseYmd(t) && f <= t && t <= today && daysBetween(t, f) + 1 <= MAX_CUSTOM_DAYS)
      return mk("custom", f, t, `${f} to ${t}`);
    return mk("7d", addDays(today, -6), today, "Last 7 days",
      `That custom range wasn't valid (use real dates, start before end, not in the future, at most ${MAX_CUSTOM_DAYS} days). Showing the last 7 days instead.`);
  }
  return mk("7d", addDays(today, -6), today, "Last 7 days");
}

export type PriorityRow = { priority: 1 | 2 | 3; open: number; done: number; overdue: number; completedInRange: number };
export type Analytics = {
  range: Range;
  snapshot: { total: number; open: number; done: number; completionPct: number | null; overdue: number };
  period: {
    created: number; completed: number;
    onTime: number; late: number; noDeadline: number;
    dueInRange: number; dueDone: number; dueMissed: number;
    estMinutesCompleted: number; completedWithoutEstimate: number;
  };
  daily: { date: string; created: number; completed: number }[];
  byPriority: PriorityRow[];
  overdueTasks: { id: number; title: string; priority: number; daysOverdue: number }[];
  insights: string[];
};

export function analyze(tasks: Task[], range: Range, today: string, defaultMinutes: number): Analytics {
  const open = tasks.filter((t) => t.status === "todo");
  const done = tasks.filter((t) => t.status === "done");
  const isOverdue = (t: Task) => t.status === "todo" && !!t.due_date && t.due_date < today;
  const overdueTasks = open
    .filter(isOverdue)
    .map((t) => ({ id: t.id, title: t.title, priority: t.priority, daysOverdue: Math.max(1, daysBetween(today, t.due_date!)) }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue || a.priority - b.priority || a.id - b.id);

  const daily = Array.from({ length: range.days }, (_, i) => ({ date: addDays(range.from, i), created: 0, completed: 0 }));
  const idx = new Map(daily.map((d, i) => [d.date, i]));
  const weekday = [0, 0, 0, 0, 0, 0, 0];

  const period = {
    created: 0, completed: 0, onTime: 0, late: 0, noDeadline: 0,
    dueInRange: 0, dueDone: 0, dueMissed: 0, estMinutesCompleted: 0, completedWithoutEstimate: 0,
  };
  const byPriority: PriorityRow[] = ([1, 2, 3] as const).map((priority) => ({ priority, open: 0, done: 0, overdue: 0, completedInRange: 0 }));
  const row = (p: number) => byPriority[(p >= 1 && p <= 3 ? p : 2) - 1];

  for (const t of tasks) {
    const r = row(t.priority);
    if (t.status === "todo") { r.open++; if (isOverdue(t)) r.overdue++; } else r.done++;

    const c = localDateFromUtcStamp(t.created_at);
    if (c && idx.has(c)) { daily[idx.get(c)!].created++; period.created++; }

    if (t.due_date && t.due_date >= range.from && t.due_date <= range.to) {
      period.dueInRange++;
      if (t.status === "done") period.dueDone++;
      else if (t.due_date < today) period.dueMissed++;
    }

    if (t.status === "done") {
      const d = localDateFromUtcStamp(t.completed_at);
      if (d && idx.has(d)) {
        daily[idx.get(d)!].completed++;
        period.completed++;
        r.completedInRange++;
        const dt = parseYmd(d);
        if (dt) weekday[(dt.getUTCDay() + 6) % 7]++;
        if (!t.due_date) period.noDeadline++;
        else if (d <= t.due_date) period.onTime++;
        else period.late++;
        if (t.est_minutes) period.estMinutesCompleted += t.est_minutes;
        else period.completedWithoutEstimate++;
      }
    }
  }

  const total = tasks.length;
  const insights: string[] = [];
  if (overdueTasks.length > 0) {
    const high = overdueTasks.filter((t) => t.priority === 1).length;
    const o = overdueTasks[0];
    insights.push(
      `You have ${overdueTasks.length} overdue task${overdueTasks.length === 1 ? "" : "s"}${high ? `, ${high} high priority` : ""}. ` +
        `The longest overdue is "${o.title}" (${o.daysOverdue} day${o.daysOverdue === 1 ? "" : "s"} late).`
    );
  }
  const withDeadline = period.onTime + period.late;
  if (withDeadline >= 3)
    insights.push(`Of the ${withDeadline} tasks with deadlines you finished in this period, ${period.onTime} (${Math.round((period.onTime / withDeadline) * 100)}%) were finished on or before their due date.`);
  if (period.completed >= 5) {
    const max = Math.max(...weekday);
    const days = weekday.flatMap((n, i) => (n === max ? [WEEKDAYS[i]] : []));
    if (days.length === 1) insights.push(`${days[0]} was your most productive day in this period: ${max} of ${period.completed} completions.`);
  }
  const noEst = open.filter((t) => !t.est_minutes).length;
  if (noEst > 0)
    insights.push(`${noEst} open task${noEst === 1 ? " has" : "s have"} no time estimate. The planner assumes ${defaultMinutes} minutes for each, so adding estimates makes your daily plan more accurate.`);
  if (period.completed === 0 && open.length > 0) insights.push("No tasks were completed in this period.");

  return {
    range,
    snapshot: { total, open: open.length, done: done.length, completionPct: total ? Math.round((done.length / total) * 100) : null, overdue: overdueTasks.length },
    period, daily, byPriority, overdueTasks: overdueTasks.slice(0, 5), insights,
  };
}
