import type { Task } from "@/lib/db";
import { toggleTask, deleteTask, updateTask } from "../task-actions";
import TaskFields from "./task-form";

const PRI = { 1: ["High", "bg-red-500/20 text-red-300"], 2: ["Medium", "bg-amber-500/20 text-amber-300"], 3: ["Low", "bg-emerald-500/20 text-emerald-300"] } as const;

export default function TaskItem({ task, today }: { task: Task; today: string }) {
  const done = task.status === "done";
  const overdue = !done && task.due_date !== null && task.due_date < today;
  const [pl, pc] = PRI[task.priority as 1 | 2 | 3];
  return (
    <li className="rounded-xl border border-white/10 bg-white/[0.03] p-4" data-testid="task">
      <div className="flex items-start gap-3">
        <form action={toggleTask}>
          <input type="hidden" name="id" value={task.id} />
          <button aria-label={done ? "Mark as not done" : "Mark as done"} className={`mt-0.5 h-5 w-5 rounded-full border ${done ? "border-cyan-400 bg-cyan-400" : "border-white/30"}`} />
        </form>
        <div className="min-w-0 flex-1">
          <p className={`font-medium ${done ? "text-white/40 line-through" : ""}`}>{task.title}</p>
          {task.notes && <p className="mt-0.5 text-sm text-white/50">{task.notes}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-2 py-0.5 ${pc}`}>{pl}</span>
            {task.due_date && (
              <span className={`rounded-full px-2 py-0.5 ${overdue ? "bg-red-500/20 text-red-300" : "bg-white/10 text-white/60"}`}>
                {overdue ? "Overdue · " : task.due_date === today ? "Today · " : "Due "}
                {task.due_date}
              </span>
            )}
            {task.est_minutes && <span className="rounded-full bg-white/10 px-2 py-0.5 text-white/60">{task.est_minutes} min</span>}
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer text-xs text-cyan-400">Edit</summary>
            <form action={updateTask} className="mt-2 space-y-2">
              <input type="hidden" name="id" value={task.id} />
              <TaskFields task={task} />
              <button className="rounded-lg bg-cyan-400 px-3 py-1.5 text-xs font-semibold text-black">Save</button>
            </form>
          </details>
        </div>
        <form action={deleteTask}>
          <input type="hidden" name="id" value={task.id} />
          <button className="text-xs text-white/40 hover:text-red-400">Delete</button>
        </form>
      </div>
    </li>
  );
}
