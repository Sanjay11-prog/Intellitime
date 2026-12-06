import type { Task } from "./db";
import type { Plan } from "./planner";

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