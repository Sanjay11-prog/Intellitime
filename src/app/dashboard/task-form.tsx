import type { Task } from "@/lib/db";

const field =
  "rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-cyan-400";

export default function TaskFields({ task }: { task?: Task }) {
  return (
    <>
      <input name="title" defaultValue={task?.title} placeholder="What needs doing?" required maxLength={200} className={`${field} w-full`} />
      <input name="notes" defaultValue={task?.notes} placeholder="Notes (optional)" maxLength={1000} className={`${field} w-full`} />
      <div className="flex flex-wrap gap-2">
        <select name="priority" defaultValue={task?.priority ?? 2} className={field}>
          <option value={1}>High priority</option>
          <option value={2}>Medium priority</option>
          <option value={3}>Low priority</option>
        </select>
        <input name="due_date" type="date" defaultValue={task?.due_date ?? ""} className={field} />
        <input name="est_minutes" type="number" min={1} max={1440} defaultValue={task?.est_minutes ?? ""} placeholder="Est. minutes" className={`${field} w-32`} />
      </div>
    </>
  );
}
