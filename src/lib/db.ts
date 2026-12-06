import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const dir = path.join(process.cwd(), "data");
fs.mkdirSync(dir, { recursive: true });

const globalForDb = globalThis as unknown as { db?: DatabaseSync };

// Versioned migrations. Each runs once, inside a transaction, and records its
// version in PRAGMA user_version. Never edit an old migration; add a new one.
type Migration = { version: number; up: (db: DatabaseSync) => void };
const MIGRATIONS: Migration[] = [
  {
    // Baseline: the schema from Steps 1-5. Safe to run on existing databases.
    version: 1,
    up: (db) =>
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
      `),
  },
  {
    // Task history log + per-user time zone. Only adds; existing rows are untouched.
    version: 2,
    up: (db) =>
      db.exec(`
        ALTER TABLE users ADD COLUMN timezone TEXT;
        CREATE TABLE task_events (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          task_id INTEGER NOT NULL,
          type TEXT NOT NULL CHECK (type IN ('created','completed','reopened','deleted')),
          at TEXT NOT NULL DEFAULT (datetime('now')),
          priority INTEGER,
          due_date TEXT,
          est_minutes INTEGER
        );
        CREATE INDEX idx_events_user_at ON task_events(user_id, at);
        INSERT INTO task_events (user_id, task_id, type, at, priority, due_date, est_minutes)
          SELECT user_id, id, 'created', created_at, priority, due_date, est_minutes FROM tasks;
        INSERT INTO task_events (user_id, task_id, type, at, priority, due_date, est_minutes)
          SELECT user_id, id, 'completed', completed_at, priority, due_date, est_minutes
          FROM tasks WHERE status = 'done' AND completed_at IS NOT NULL;
      `),
  },
  {
    // Lets a manual time-zone choice stick (auto-detect never overwrites it). Additive only.
    version: 3,
    up: (db) => db.exec("ALTER TABLE users ADD COLUMN timezone_manual INTEGER NOT NULL DEFAULT 0;"),
  },
  {
    // Break length between planned tasks (0-15 minutes). Additive only.
    version: 4,
    up: (db) => db.exec("ALTER TABLE users ADD COLUMN break_minutes INTEGER NOT NULL DEFAULT 5;"),
  },
];

function backupBeforeMigrating(db: DatabaseSync, from: number) {
  const hasUsers = db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='users'").get();
  if (!hasUsers) return; // brand-new database, nothing to protect
  const backups = path.join(dir, "backups");
  fs.mkdirSync(backups, { recursive: true });
  const prefix = `intellitime-before-v${from + 1}-`;
  if (fs.readdirSync(backups).some((f) => f.startsWith(prefix))) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(backups, `${prefix}${stamp}.db`);
  db.prepare("VACUUM INTO ?").run(file); // consistent snapshot; throws if it fails, so we never migrate without a backup
}

function migrate(db: DatabaseSync) {
  const current = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
  const pending = MIGRATIONS.filter((m) => m.version > current);
  if (pending.length === 0) return;
  backupBeforeMigrating(db, current);
  for (const m of pending) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const now = (db.prepare("PRAGMA user_version").get() as { user_version: number }).user_version;
      if (now < m.version) {
        // another process may have migrated while we waited for the lock; only run if still needed
        m.up(db);
        db.exec(`PRAGMA user_version = ${m.version}`);
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
}

export const db = globalForDb.db ?? new DatabaseSync(path.join(dir, "intellitime.db"));
db.exec("PRAGMA busy_timeout = 10000"); // wait up to 10s for other connections instead of failing with "database is locked"
migrate(db);
if (process.env.NODE_ENV !== "production") globalForDb.db = db;

export function tx<T>(fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const r = fn();
    db.exec("COMMIT");
    return r;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}

export type User = {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  timezone: string | null; // IANA name, e.g. "Asia/Kolkata"
  timezone_manual: number; // 1 = the user chose it in Settings, so auto-detect must not change it
  break_minutes: number; // minutes of break between planned tasks (0-15)
};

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

export type TaskEventType = "created" | "completed" | "reopened" | "deleted";

// Append-only history. Call inside the same tx() as the change it records.
export function logEvent(
  userId: number,
  taskId: number,
  type: TaskEventType,
  t: { priority: number; due_date: string | null; est_minutes: number | null }
) {
  db.prepare(
    "INSERT INTO task_events (user_id, task_id, type, priority, due_date, est_minutes) VALUES (?,?,?,?,?,?)"
  ).run(userId, taskId, type, t.priority, t.due_date, t.est_minutes);
}
