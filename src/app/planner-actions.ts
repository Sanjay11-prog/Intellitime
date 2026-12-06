"use server";
import { db, type Task } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { askGemini } from "@/lib/gemini";
import { buildPlan, parseWindow } from "@/lib/planner";
import { todayIn } from "@/lib/analytics";
import { planFacts, splitTasks } from "@/lib/schedule";

export type AdviceState = { advice?: string; error?: string };
const last = new Map<number, number>();
const clean = (s: string) => s.replace(/[\r\n]+/g, " ").slice(0, 100);

export async function askAI(_: AdviceState, form: FormData): Promise<AdviceState> {
  const user = await getUser();
  if (!user) return { error: "Please log in again." };
  const now = Date.now();
  if (now - (last.get(user.id) ?? 0) < 8000) return { error: "Please wait a few seconds between requests." };
  last.set(user.id, now);

  const w = parseWindow(form.get("start"), form.get("hours"), undefined, user.timezone);
  const today = todayIn(user.timezone);
  const tasks = db.prepare("SELECT * FROM tasks WHERE user_id = ? AND status = 'todo'").all(user.id) as Task[];
  if (tasks.length === 0) return { error: "Add some tasks first, then ask for advice." };
  const planTasks = form.get("split") === "1" ? splitTasks(tasks) : tasks;
  const plan = buildPlan(planTasks, { today, startMin: w.startMin, availableMinutes: w.availableMinutes, breakMinutes: user.break_minutes });
  const facts = planFacts(plan, today);
  const pri = ["", "High", "Medium", "Low"];
  const prompt = [
    `Today is ${today}. I have ${w.availableMinutes} minutes available starting at ${w.startStr}.`,
    `Facts calculated by the app: ${facts.planned} minutes planned, ${facts.free} minutes free, ${facts.fit} tasks scheduled, ${facts.notFit} did not fit.`,
    ...(facts.risks.length ? ["Deadline risks: " + facts.risks.map((r) => `${clean(r.task.title)} (${r.message})`).join("; ")] : []),
    "Scheduled today (time | priority | status | title):",
    ...plan.blocks.map((b) => `${b.start}-${b.end} | ${pri[b.task.priority]} | ${b.reason} | ${clean(b.task.title)}`),
    "Did not fit:",
    ...(plan.overflow.length ? plan.overflow.map((o) => `${pri[o.task.priority]} | ${o.reason} | ${clean(o.task.title)}`) : ["(none)"]),
    "In under 120 words: 1) one sentence on why this order works, 2) the biggest risk to my deadlines, 3) one practical tip. Do not invent tasks. Use only the numbers given above. Do not change the order or do any maths.",
  ].join("\n");
  const r = await askGemini(prompt);
  return r.text ? { advice: r.text } : { error: r.error };
}
