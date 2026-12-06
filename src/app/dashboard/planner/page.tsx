import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { db, type Task } from "@/lib/db";
import { todayIn } from "@/lib/analytics";
import { aiEnabled } from "@/lib/gemini";
import { buildPlan, parseWindow, DEFAULT_MIN } from "@/lib/planner";
import { deadlineRisks, forecast, splitTasks } from "@/lib/schedule";
import Nav from "../nav";
import AdviceBox from "./advice-box";

const PRI = { 1: "border-red-400", 2: "border-amber-400", 3: "border-emerald-400" } as const;
const field = "rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-gold";

export default async function Planner({ searchParams }: { searchParams: Promise<{ start?: string; hours?: string; split?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const w = parseWindow(sp.start, sp.hours, undefined, user.timezone);
  const today = todayIn(user.timezone);
  const tasks = db.prepare("SELECT * FROM tasks WHERE user_id = ?").all(user.id) as Task[];
  const planTasks = sp.split === "1" ? splitTasks(tasks) : tasks;
  const breakMinutes = user.break_minutes;
  const plan = buildPlan(planTasks, { today, startMin: w.startMin, availableMinutes: w.availableMinutes, breakMinutes });
  const hasOpen = plan.blocks.length + plan.overflow.length > 0;
  const risks = deadlineRisks(plan.overflow, today);
  const fc = forecast(planTasks, { today, startMin: w.startMin, availableMinutes: w.availableMinutes, laterMinutes: Math.round(w.hours * 60) }, (ts, win) => buildPlan(ts, { ...win, breakMinutes }));

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-6 sm:p-8">
      <Nav user={user} active="planner" />
      <form className="flex flex-wrap items-end gap-3 rounded-2xl border border-white/10 glass p-4">
        <label className="text-xs text-white/50">Start time
          <input type="time" name="start" defaultValue={w.startStr} className={`${field} mt-1 block`} />
        </label>
        <label className="text-xs text-white/50">Hours available
          <select name="hours" defaultValue={String(w.hours)} className={`${field} mt-1 block`}>
            {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((h) => <option key={h} value={h}>{h}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 pb-2 text-xs text-white/50"><input type="checkbox" name="split" value="1" defaultChecked={sp.split === "1"} /> Split big tasks (max 90 min)</label>
        <button className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-wine-ink">Plan my day</button>
      </form>

      {!hasOpen && <p className="text-sm text-white/40">No open tasks. Add tasks on the Tasks tab and they will be scheduled here.</p>}

      {hasOpen && (
        <section className="space-y-3">
          <p className="text-sm text-white/50" data-testid="summary">
            {plan.usedMinutes} of {plan.availableMinutes} minutes planned. Tasks without an estimate count as {DEFAULT_MIN} minutes, with {breakMinutes}-minute breaks.
          </p>
          <ol className="space-y-2">
            {plan.blocks.map((b) => (
              <li key={b.task.id} data-testid="block" className={`flex gap-4 rounded-xl border-l-4 glass p-3 ${PRI[b.task.priority as 1 | 2 | 3]}`}>
                <span className="w-28 shrink-0 text-sm tabular-nums text-white/70">{b.start} – {b.end}</span>
                <span>
                  <span className="block font-medium">{b.task.title}</span>
                  <span className="text-xs text-white/50">{b.reason}</span>
                </span>
              </li>
            ))}
          </ol>
          {risks.length > 0 && (
            <div role="alert" data-testid="risks" className="rounded-xl border border-red-400/60 glass p-3 text-sm">
              <p className="font-medium text-red-300">Deadline risk</p>
              <ul className="mt-1 space-y-1 text-white/70">
                {risks.map((r) => <li key={r.task.id}>{r.task.title} <span className="text-white/50">({r.message})</span></li>)}
              </ul>
            </div>
          )}
          {plan.overflow.length > 0 && (
            <div>
              <h2 className="mt-4 text-sm font-medium uppercase tracking-wide text-white/50">Doesn’t fit today</h2>
              <ul className="mt-2 space-y-1 text-sm text-white/60" data-testid="overflow">
                {plan.overflow.map((o) => <li key={o.task.id}>{o.task.title} <span className="text-white/40">· {o.reason}</span></li>)}
              </ul>
            </div>
          )}
        </section>
      )}

      {hasOpen && (
        <section className="space-y-2" data-testid="forecast">
          <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">Next 7 days</h2>
          <div className="glass space-y-2 rounded-2xl border border-white/10 p-4 text-sm">
            {fc.days.map((d) => (
              <div key={d.date} data-testid="forecast-day">
                <p className="text-white/70"><span className="tabular-nums">{d.date}</span> <span className="text-white/40">· {d.usedMinutes} of {d.availableMinutes} min</span></p>
                {d.blocks.length > 0 && <p className="text-white/60">{d.blocks.map((b) => b.task.title).join(", ")}</p>}
              </div>
            ))}
          </div>
          {fc.misses.length > 0 && (
            <div role="alert" data-testid="forecast-misses" className="rounded-xl border border-red-400/60 glass p-3 text-sm">
              <p className="font-medium text-red-300">May miss deadline</p>
              <ul className="mt-1 space-y-1 text-white/70">
                {fc.misses.map((m) => <li key={m.task.id}>{m.task.title} <span className="text-white/50">({m.message})</span></li>)}
              </ul>
            </div>
          )}
          {fc.unplaced.length > 0 && <p className="text-xs text-white/40">{fc.unplaced.length} open task{fc.unplaced.length === 1 ? "" : "s"} did not fit in the next 7 days.</p>}
        </section>
      )}

{hasOpen && (aiEnabled()
        ? <AdviceBox start={w.startStr} hours={w.hours} split={sp.split === "1"} />
        : <p className="rounded-xl border border-white/10 p-4 text-sm text-white/50" data-testid="ai-off">AI coach is off. Add GEMINI_API_KEY to .env.local and restart the server to turn it on. The plan above works without it.</p>)}
    </main>
  );
}
