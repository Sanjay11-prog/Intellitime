import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { db, type Task } from "@/lib/db";
import { todayIn } from "@/lib/analytics";
import Nav from "./nav";
import { addTask } from "../task-actions";
import TaskFields from "./task-form";
import TaskItem from "./task-item";

export default async function Dashboard() {
  const user = await getUser();
  if (!user) redirect("/login");
  const today = todayIn(user.timezone);

  const tasks = db
    .prepare(
      `SELECT * FROM tasks WHERE user_id = ?
       ORDER BY (status='done'), due_date IS NULL, due_date, priority, id`
    )
    .all(user.id) as Task[];

  const open = tasks.filter((t) => t.status === "todo");
  const done = tasks.filter((t) => t.status === "done");
  const overdue = open.filter((t) => t.due_date && t.due_date < today).length;
  const dueToday = open.filter((t) => t.due_date === today).length;

  const stats = [
    ["Open", open.length],
    ["Due today", dueToday],
    ["Overdue", overdue],
    ["Done", done.length],
  ] as const;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 p-6 sm:p-8">
      <Nav user={user} active="tasks" />

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, n]) => (
          <div key={label} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
            <p className="text-2xl font-semibold" data-stat={label}>{n}</p>
            <p className="text-xs text-white/50">{label}</p>
          </div>
        ))}
      </section>

      {(overdue > 0 || dueToday > 0) && (
        <section className="rounded-2xl border border-cyan-400/30 bg-cyan-400/5 p-4" data-testid="focus">
          <h2 className="text-sm font-medium text-cyan-300">Focus today</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {open
              .filter((t) => t.due_date && t.due_date <= today)
              .sort((a, b) => a.priority - b.priority || (a.due_date! < b.due_date! ? -1 : 1))
              .map((t) => (
                <li key={t.id} className="flex justify-between gap-3">
                  <span>{t.title}</span>
                  <span className={t.due_date! < today ? "text-red-300" : "text-white/50"}>
                    {t.due_date! < today ? "Overdue" : "Today"}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      )}

      <form action={addTask} className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <TaskFields />
        <button className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black">Add task</button>
      </form>

      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">To do</h2>
        {open.length === 0 && <p className="text-sm text-white/40">Nothing open. Add your first task above.</p>}
        <ul className="space-y-3">{open.map((t) => <TaskItem key={t.id} task={t} today={today} />)}</ul>
      </section>

      {done.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">Completed</h2>
          <ul className="space-y-3">{done.map((t) => <TaskItem key={t.id} task={t} today={today} />)}</ul>
        </section>
      )}
    </main>
  );
}
