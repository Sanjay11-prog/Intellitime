import Link from "next/link";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { db, type Task } from "@/lib/db";
import { todayIn } from "@/lib/analytics";
import Nav from "../nav";
import TaskItem from "../task-item";

const DOT = { 1: "bg-red-400", 2: "bg-amber-400", 3: "bg-emerald-400" } as const;
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const pad = (n: number) => String(n).padStart(2, "0");

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string; d?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const today = todayIn(user.timezone);

  const valid = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m ?? "") ? sp.m! : today.slice(0, 7);
  const [y, m] = valid.split("-").map(Number);
  // Month maths is done in UTC on plain calendar dates, so the server's own time zone never matters.
  const first = new Date(Date.UTC(y, m - 1, 1));
  const offset = (first.getUTCDay() + 6) % 7; // Monday first
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const prev = new Date(Date.UTC(y, m - 2, 1)), next = new Date(Date.UTC(y, m, 1));
  const key = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
  const label = first.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

  const tasks = db
    .prepare("SELECT * FROM tasks WHERE user_id = ? AND due_date LIKE ? ORDER BY priority, id")
    .all(user.id, `${valid}-%`) as Task[];
  const byDay = new Map<string, Task[]>();
  for (const t of tasks) byDay.set(t.due_date!, [...(byDay.get(t.due_date!) ?? []), t]);

  const selected = /^\d{4}-\d{2}-\d{2}$/.test(sp.d ?? "") && sp.d!.startsWith(valid) ? sp.d! : today.startsWith(valid) ? today : `${valid}-01`;
  const dayTasks = byDay.get(selected) ?? [];

  const cells: (string | null)[] = [...Array(offset).fill(null), ...Array.from({ length: total }, (_, i) => `${valid}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-6 sm:p-8">
      <Nav user={user} active="calendar" />
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold" data-testid="month">{label}</h2>
        <div className="flex gap-2 text-sm">
          <Link href={`?m=${key(prev)}`} className="rounded-lg border border-white/15 px-3 py-1" aria-label="Previous month">‹</Link>
          <Link href={`?m=${today.slice(0, 7)}`} className="rounded-lg border border-white/15 px-3 py-1">Today</Link>
          <Link href={`?m=${key(next)}`} className="rounded-lg border border-white/15 px-3 py-1" aria-label="Next month">›</Link>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs text-white/40">{DAYS.map((d) => <div key={d}>{d}</div>)}</div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((c, i) => {
          if (!c) return <div key={i} />;
          const list = byDay.get(c) ?? [];
          const open = list.filter((t) => t.status === "todo").length;
          return (
            <Link key={c} href={`?m=${valid}&d=${c}`} data-day={c}
              className={`min-h-16 rounded-lg border p-1.5 text-left text-xs sm:min-h-20 ${c === selected ? "border-cyan-400" : "border-white/10"} ${c === today ? "bg-cyan-400/10" : "bg-white/[0.03]"}`}>
              <span className={c === today ? "font-bold text-cyan-300" : "text-white/70"}>{Number(c.slice(8))}</span>
              <div className="mt-1 flex flex-wrap gap-1">
                {list.slice(0, 4).map((t) => (
                  <span key={t.id} className={`h-1.5 w-1.5 rounded-full ${t.status === "done" ? "bg-white/20" : DOT[t.priority as 1 | 2 | 3]}`} />
                ))}
              </div>
              {open > 0 && <p className="mt-1 hidden text-white/50 sm:block">{open} open</p>}
            </Link>
          );
        })}
      </div>

      <section className="space-y-3">
        <h3 className="text-sm font-medium uppercase tracking-wide text-white/50">{selected}</h3>
        {dayTasks.length === 0 && <p className="text-sm text-white/40">No tasks due this day.</p>}
        <ul className="space-y-3">{dayTasks.map((t) => <TaskItem key={t.id} task={t} today={today} />)}</ul>
      </section>
    </main>
  );
}
