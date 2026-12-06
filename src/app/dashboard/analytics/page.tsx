import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { db, type Task } from "@/lib/db";
import { DEFAULT_MIN } from "@/lib/planner";
import { analyze, resolveRange, todayIn, MAX_CUSTOM_DAYS, type TaskEvent } from "@/lib/analytics";
import Nav from "../nav";
import TzSync from "./tz-sync";

const field = "rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-cyan-400";
const PRI_LABEL = { 1: "High", 2: "Medium", 3: "Low" } as const;
const PRI_BAR = { 1: "bg-red-400", 2: "bg-amber-400", 3: "bg-emerald-400" } as const;
const RANGES = [
  ["today", "Today"],
  ["7d", "7 days"],
  ["30d", "30 days"],
  ["month", "This month"],
] as const;

const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);

function Card({ label, value, sub, id }: { label: string; value: string | number; sub?: string; id: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <p className="text-2xl font-semibold" data-stat={id}>{value}</p>
      <p className="text-xs text-white/50">{label}</p>
      {sub && <p className="mt-1 text-xs text-white/35">{sub}</p>}
    </div>
  );
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const user = await getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const tz = (db.prepare("SELECT timezone FROM users WHERE id = ?").get(user.id) as { timezone: string | null } | undefined)?.timezone ?? null;
  const today = todayIn(tz);
  const range = resolveRange(sp, today);

  const tasks = db.prepare("SELECT * FROM tasks WHERE user_id = ?").all(user.id) as Task[];
  const events = db
    .prepare("SELECT id, task_id, type, at, priority, due_date, est_minutes FROM task_events WHERE user_id = ? ORDER BY id")
    .all(user.id) as TaskEvent[];
  const a = analyze(tasks, events, range, today, DEFAULT_MIN, tz);
  const chartMax = Math.max(1, ...a.daily.flatMap((d) => [d.created, d.completed]));
  const pill = (on: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm ${on ? "bg-white/10 text-white" : "text-white/50 hover:text-white"}`;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-6 sm:p-8">
      <Nav name={user.name} active="analytics" />
      <TzSync current={tz} />

      <section className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex flex-wrap gap-1" aria-label="Date range">
          {RANGES.map(([k, l]) => (
            <Link key={k} href={`?range=${k}`} className={pill(range.key === k)}>{l}</Link>
          ))}
        </div>
        <form key={`${range.from}_${range.to}`} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="range" value="custom" />
          <label className="text-xs text-white/50">From
            <input type="date" name="from" max={today} defaultValue={range.from} className={`${field} mt-1 block`} />
          </label>
          <label className="text-xs text-white/50">To
            <input type="date" name="to" max={today} defaultValue={range.to} className={`${field} mt-1 block`} />
          </label>
          <button className="rounded-lg border border-white/15 px-3 py-2 text-sm">Apply</button>
          <span className="text-xs text-white/35">Custom range: up to {MAX_CUSTOM_DAYS} days</span>
        </form>
        {range.notice && <p className="text-sm text-amber-300" role="alert">{range.notice}</p>}
      </section>

      {a.snapshot.total === 0 ? (
        <section className="rounded-2xl border border-dashed border-white/15 p-8 text-center">
          <p className="text-sm text-white/60">No analytics yet. Analytics are built from your real tasks.</p>
          <Link href="/dashboard" className="mt-3 inline-block rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black">Add your first task</Link>
        </section>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">Overall right now</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card id="open" label="Open" value={a.snapshot.open} />
              <Card id="done" label="Done" value={a.snapshot.done} />
              <Card id="completion" label="Completion" value={a.snapshot.completionPct === null ? "–" : `${a.snapshot.completionPct}%`} sub="done of all tasks" />
              <Card id="overdue" label="Overdue" value={a.snapshot.overdue} />
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">{a.range.label}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card id="p-completed" label="Completed" value={a.period.completed} />
              <Card id="p-created" label="Created" value={a.period.created} />
              <Card
                id="p-ontime"
                label="Finished on time"
                value={a.period.onTime + a.period.late === 0 ? "–" : `${a.period.onTime} of ${a.period.onTime + a.period.late}`}
                sub={a.period.noDeadline ? `${a.period.noDeadline} had no deadline` : "tasks with deadlines"}
              />
              <Card
                id="p-est"
                label="Estimated effort done"
                value={fmtMin(a.period.estMinutesCompleted)}
                sub={a.period.completedWithoutEstimate ? `${a.period.completedWithoutEstimate} done without estimate` : "from your estimates"}
              />
            </div>
            {a.period.dueInRange > 0 && (
              <p className="text-sm text-white/60">
                {a.period.dueInRange} task{a.period.dueInRange === 1 ? " was" : "s were"} due in this period: {a.period.dueDone} done
                {a.period.dueMissed > 0 ? `, ${a.period.dueMissed} still open and past due` : ""}.
              </p>
            )}
          </section>

          <section className="space-y-2">
            <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">Daily trend</h2>
            <div
              role="img"
              aria-label={`Tasks created and completed per day, ${a.range.from} to ${a.range.to}. ${a.period.completed} completed, ${a.period.created} created.`}
              className="flex h-32 items-end gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-3"
              data-testid="trend"
            >
              {a.daily.map((d) => (
                <div key={d.date} className="flex h-full min-w-0 flex-1 items-end justify-center gap-px" title={`${d.date}: ${d.completed} completed, ${d.created} created`}>
                  <div className="w-full max-w-3 rounded-t bg-white/25" style={{ height: `${(d.created / chartMax) * 100}%` }} />
                  <div className="w-full max-w-3 rounded-t bg-cyan-400" style={{ height: `${(d.completed / chartMax) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-xs text-white/40">
              <span>{a.range.from}</span>
              <span><span className="text-cyan-300">■</span> completed &nbsp;<span className="text-white/40">■</span> created</span>
              <span>{a.range.to}</span>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">By priority</h2>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-sm" data-testid="priority">
                <thead className="text-left text-xs text-white/40">
                  <tr><th className="p-3 font-normal">Priority</th><th className="p-3 font-normal">Open</th><th className="p-3 font-normal">Done</th><th className="p-3 font-normal">Overdue</th><th className="p-3 font-normal">Done in period</th></tr>
                </thead>
                <tbody>
                  {a.byPriority.map((r) => (
                    <tr key={r.priority} className="border-t border-white/10">
                      <td className="p-3"><span className={`mr-2 inline-block h-2 w-2 rounded-full ${PRI_BAR[r.priority]}`} />{PRI_LABEL[r.priority]}</td>
                      <td className="p-3">{r.open}</td><td className="p-3">{r.done}</td><td className="p-3">{r.overdue}</td><td className="p-3">{r.completedInRange}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {a.overdueTasks.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">Most overdue</h2>
              <ul className="space-y-2 text-sm">
                {a.overdueTasks.map((t) => (
                  <li key={t.id} className="flex justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3">
                    <span>{t.title}</span>
                    <span className="shrink-0 text-red-300">{t.daysOverdue} day{t.daysOverdue === 1 ? "" : "s"} · {PRI_LABEL[t.priority as 1 | 2 | 3]}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">Insights <span className="normal-case text-white/30">· calculated from your task data, no AI</span></h2>
            {a.insights.length === 0 ? (
              <p className="text-sm text-white/40">Not enough activity in this period for insights yet.</p>
            ) : (
              <ul className="space-y-2 text-sm text-white/80" data-testid="insights">
                {a.insights.map((s, i) => <li key={i} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">{s}</li>)}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-dashed border-white/15 p-4">
            <h2 className="text-sm font-medium text-white/70">Estimated vs actual time</h2>
            <p className="mt-1 text-sm text-white/40">Not available yet. Actual time needs focus-session tracking, which is a later phase. Nothing here is estimated or guessed.</p>
          </section>

          <p className="text-xs text-white/30">
            Dates use your time zone{tz ? ` (${tz})` : ""}. Period numbers come from your task history log: undone completions don&apos;t count, and tasks completed before being deleted still do. History starts from when each task was created or completed.
          </p>
        </>
      )}
    </main>
  );
}
