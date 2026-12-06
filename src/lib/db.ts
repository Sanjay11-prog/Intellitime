import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "data");
fs.mkdirSync(dir, { recursive: true });

const globalForDb = globalThis as unknown as { db?: DatabaseSync };

function open() {
  const db = new DatabaseSync(path.join(dir, "intellitime.db"));
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id),
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 2,
      due_date TEXT,
      est_minutes INTEGER,
      status TEXT NOT NULL DEFAULT 'todo',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      completed_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, status);
  `);
  return db;
}

export const db = globalForDb.db ?? open();
if (process.env.NODE_ENV !== "production") globalForDb.db = db;

export type User = { id: number; name: string; email: string; password_hash: string };

export type Task = {
  id: number;
  user_id: number;
  title: string;
  notes: string;
  priority: number; // 1 high, 2 medium, 3 low
  due_date: string | null; // YYYY-MM-DD
  est_minutes: number | null;
  status: "todo" | "done";
  created_at: string;
  completed_at: string | null;
};
