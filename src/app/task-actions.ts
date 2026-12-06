"use server";
import { revalidatePath } from "next/cache";
import { db, tx, logEvent, type Task } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { isRealDate } from "@/lib/validate";

async function uid() {
  const u = await getUser();
  if (!u) throw new Error("Not signed in");
  return u.id;
}

function parse(form: FormData) {
  const title = String(form.get("title") ?? "").trim().slice(0, 200);
  const notes = String(form.get("notes") ?? "").trim().slice(0, 1000);
  const p = Number(form.get("priority"));
  const priority = [1, 2, 3].includes(p) ? p : 2;
  const d = String(form.get("due_date") ?? "");
  const due_date = isRealDate(d) ? d : null; // rejects impossible dates like 2026-02-31
  const m = parseInt(String(form.get("est_minutes") ?? ""), 10);
  const est_minutes = Number.isFinite(m) && m > 0 && m <= 1440 ? m : null;
  return { title, notes, priority, due_date, est_minutes };
}

export async function addTask(form: FormData) {
  const user = await uid();
  const t = parse(form);
  if (!t.title) return;
  tx(() => {
    const res = db
      .prepare("INSERT INTO tasks (user_id, title, notes, priority, due_date, est_minutes) VALUES (?,?,?,?,?,?)")
      .run(user, t.title, t.notes, t.priority, t.due_date, t.est_minutes);
    logEvent(user, Number(res.lastInsertRowid), "created", t);
  });
  revalidatePath("/dashboard", "layout");
}

export async function updateTask(form: FormData) {
  const user = await uid();
  const t = parse(form);
  const id = Number(form.get("id"));
  if (!t.title) return;
  db.prepare(
    "UPDATE tasks SET title=?, notes=?, priority=?, due_date=?, est_minutes=? WHERE id=? AND user_id=?"
  ).run(t.title, t.notes, t.priority, t.due_date, t.est_minutes, id, user);
  revalidatePath("/dashboard", "layout");
}

export async function toggleTask(form: FormData) {
  const user = await uid();
  const id = Number(form.get("id"));
  tx(() => {
    const cur = db.prepare("SELECT * FROM tasks WHERE id=? AND user_id=?").get(id, user) as Task | undefined;
    if (!cur) return;
    db.prepare(
      `UPDATE tasks SET
         status = CASE status WHEN 'done' THEN 'todo' ELSE 'done' END,
         completed_at = CASE status WHEN 'done' THEN NULL ELSE datetime('now') END
       WHERE id=? AND user_id=?`
    ).run(id, user);
    logEvent(user, id, cur.status === "done" ? "reopened" : "completed", cur);
  });
  revalidatePath("/dashboard", "layout");
}

export async function deleteTask(form: FormData) {
  const user = await uid();
  const id = Number(form.get("id"));
  tx(() => {
    const cur = db.prepare("SELECT * FROM tasks WHERE id=? AND user_id=?").get(id, user) as Task | undefined;
    if (!cur) return;
    db.prepare("DELETE FROM tasks WHERE id=? AND user_id=?").run(id, user);
    logEvent(user, id, "deleted", cur);
  });
  revalidatePath("/dashboard", "layout");
}
