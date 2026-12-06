import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";

const DB_TS = pathToFileURL(path.resolve("src/lib/db.ts")).href;

// Runs src/lib/db.ts (which migrates on import) in a throwaway folder, never touching the real data/ folder.
function openWith(cwd, script) {
  const r = spawnSync(process.execPath, ["--no-warnings", "--input-type=module", "-e", `import { db } from ${JSON.stringify(DB_TS)}; ${script}`], { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "intellitime-mig-"));

test("fresh database migrates to the latest version with the new column", () => {
  const cwd = tmp();
  try {
    const out = openWith(cwd, `console.log(db.prepare("PRAGMA user_version").get().user_version + "|" + db.prepare("PRAGMA table_info(users)").all().map(c=>c.name).join(","));`);
    const [v, cols] = out.split("|");
    assert.equal(Number(v), 4);
    assert.ok(cols.includes("timezone") && cols.includes("timezone_manual"));
    assert.equal(fs.existsSync(path.join(cwd, "data", "backups")), false, "a brand-new database needs no backup");
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
});

test("existing v2 database: v3 keeps all data, defaults to automatic, and takes a backup first", () => {
  const cwd = tmp();
  try {
    fs.mkdirSync(path.join(cwd, "data"));
    const file = path.join(cwd, "data", "intellitime.db");
    const old = new DatabaseSync(file);
    old.exec(`
      CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), timezone TEXT);
      CREATE TABLE tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', priority INTEGER NOT NULL DEFAULT 2, due_date TEXT, est_minutes INTEGER, status TEXT NOT NULL DEFAULT 'todo', created_at TEXT NOT NULL DEFAULT (datetime('now')), completed_at TEXT);
      CREATE TABLE task_events (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, task_id INTEGER NOT NULL, type TEXT NOT NULL CHECK (type IN ('created','completed','reopened','deleted')), at TEXT NOT NULL DEFAULT (datetime('now')), priority INTEGER, due_date TEXT, est_minutes INTEGER);
      INSERT INTO users (name,email,password_hash,timezone) VALUES ('A','a@test.dev','hash','Asia/Kolkata');
      INSERT INTO tasks (user_id,title) VALUES (1,'keep me');
      INSERT INTO task_events (user_id,task_id,type) VALUES (1,1,'created');
      PRAGMA user_version = 2;`);
    old.close();

    const out = openWith(cwd, `console.log(JSON.stringify({v: db.prepare("PRAGMA user_version").get().user_version, u: db.prepare("SELECT name,timezone,timezone_manual FROM users").all(), t: db.prepare("SELECT title FROM tasks").all(), e: db.prepare("SELECT COUNT(*) n FROM task_events").get().n}));`);
    const r = JSON.parse(out);
    assert.equal(r.v, 4);
    assert.deepEqual(r.u, [{ name: "A", timezone: "Asia/Kolkata", timezone_manual: 0 }]);
    assert.deepEqual(r.t, [{ title: "keep me" }]);
    assert.equal(r.e, 1);

    const backups = fs.readdirSync(path.join(cwd, "data", "backups")).filter((f) => f.startsWith("intellitime-before-v3-"));
    assert.equal(backups.length, 1, "exactly one backup should be taken before v3");
    const b = new DatabaseSync(path.join(cwd, "data", "backups", backups[0]));
    assert.equal(b.prepare("PRAGMA user_version").get().user_version, 2, "backup is the pre-migration state");
    assert.equal(b.prepare("SELECT COUNT(*) n FROM users").get().n, 1);
    b.close();

    // Running again changes nothing and makes no second backup.
    openWith(cwd, `db.prepare("SELECT 1").get();`);
    assert.equal(fs.readdirSync(path.join(cwd, "data", "backups")).length, 1);
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
});

test("v3 database: v4 adds break_minutes (default 5), keeps data, backs up first", () => {
  const cwd = tmp();
  try {
    fs.mkdirSync(path.join(cwd, "data"));
    const old = new DatabaseSync(path.join(cwd, "data", "intellitime.db"));
    old.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')), timezone TEXT, timezone_manual INTEGER NOT NULL DEFAULT 0);
      INSERT INTO users (name,email,password_hash,timezone) VALUES ('A','a@test.dev','hash','Asia/Kolkata');
      PRAGMA user_version = 3;`);
    old.close();
    const out = openWith(cwd, `console.log(JSON.stringify({v: db.prepare("PRAGMA user_version").get().user_version, u: db.prepare("SELECT name,timezone,break_minutes FROM users").all()}));`);
    const r = JSON.parse(out);
    assert.equal(r.v, 4);
    assert.deepEqual(r.u, [{ name: "A", timezone: "Asia/Kolkata", break_minutes: 5 }]);
    const b = fs.readdirSync(path.join(cwd, "data", "backups")).filter((f) => f.startsWith("intellitime-before-v4-"));
    assert.equal(b.length, 1);
    const bak = new DatabaseSync(path.join(cwd, "data", "backups", b[0]));
    assert.equal(bak.prepare("PRAGMA user_version").get().user_version, 3);
    bak.close();
  } finally { fs.rmSync(cwd, { recursive: true, force: true }); }
});