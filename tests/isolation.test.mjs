import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Static guard tests for user-data isolation. They read the source code and fail if a query or a page
// stops being scoped to the signed-in user. They complement (not replace) the manual two-account test.

const SRC = path.resolve("src");
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(e.name) ? [p] : [];
  });
}
const files = walk(SRC);
const rel = (f) => path.relative(process.cwd(), f).replaceAll("\\", "/");

// Every db.prepare("...") call, with its SQL text.
function queries() {
  const out = [];
  const re = /\.prepare\(\s*(`[\s\S]*?`|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')/g;
  for (const f of files) {
    const s = fs.readFileSync(f, "utf8");
    for (const m of s.matchAll(re)) out.push({ file: rel(f), sql: m[1].slice(1, -1).replace(/\s+/g, " ").trim() });
  }
  return out;
}
const Q = queries();

test("the scan actually finds the app's queries (guards against a broken scanner)", () => {
  assert.ok(Q.length >= 15, `only found ${Q.length} queries`);
  assert.ok(Q.some((q) => /FROM tasks/i.test(q.sql)));
  assert.ok(Q.some((q) => /task_events/i.test(q.sql)));
});

test("no query is built by pasting text into SQL (SQL-injection guard)", () => {
  for (const q of Q) assert.ok(!q.sql.includes("${"), `${q.file}: ${q.sql}`);
});

test("every query on tasks or task_events is limited to one user", () => {
  for (const q of Q.filter((x) => /\b(tasks|task_events)\b/i.test(x.sql))) {
    if (/^INSERT/i.test(q.sql)) assert.match(q.sql, /\(\s*user_id\b/i, `${q.file}: INSERT must set user_id: ${q.sql}`);
    else assert.match(q.sql, /\buser_id\s*=\s*\?/i, `${q.file}: missing "user_id = ?": ${q.sql}`);
  }
});

test("every read/change of the users table targets exactly one row by id or email", () => {
  for (const q of Q.filter((x) => /\busers\b/i.test(x.sql))) {
    if (/^INSERT/i.test(q.sql)) continue;
    if (/\bsqlite_master\b/i.test(q.sql)) continue; // schema check in db.ts, reads no user data
    assert.match(q.sql, /\bWHERE\b[^;]*\b(id|email)\s*=\s*\?/i, `${q.file}: ${q.sql}`);
  }
});

test("task and planner actions all require a signed-in user", () => {
  for (const f of ["src/app/task-actions.ts", "src/app/planner-actions.ts", "src/app/tz-actions.ts"]) {
    const s = fs.readFileSync(f, "utf8");
    const parts = s.split(/^export async function /m).slice(1);
    assert.ok(parts.length > 0, f);
    for (const body of parts) {
      const name = body.slice(0, body.indexOf("("));
      assert.match(body, /\b(uid|getUser)\(\)/, `${f}: ${name}() never checks who is signed in`);
    }
  }
});

test("every dashboard page checks the session and redirects to login", () => {
  const pages = files.filter((f) => rel(f).startsWith("src/app/dashboard/") && f.endsWith("page.tsx"));
  assert.ok(pages.length >= 5, `found ${pages.length} dashboard pages`);
  for (const f of pages) {
    const s = fs.readFileSync(f, "utf8");
    assert.match(s, /getUser\(\)/, rel(f));
    assert.match(s, /redirect\("\/login"\)/, rel(f));
  }
});

test("session lookups use the signed token's user id, never a value from the request", () => {
  const s = fs.readFileSync("src/lib/auth.ts", "utf8");
  assert.match(s, /jwtVerify\(/);
  assert.match(s, /payload\.uid/);
});
