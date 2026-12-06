"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db, type User } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";
import { cleanTimezone } from "@/lib/timezones";
import { isUniqueViolation, DUMMY_BCRYPT_HASH } from "@/lib/validate";

export type FormState = { error?: string; name?: string; email?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function register(_: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (name.length < 2) return { error: "Please enter your name.", name, email };
  if (!EMAIL.test(email)) return { error: "Please enter a valid email.", name, email };
  if (password.length < 8) return { error: "Password must be at least 8 characters.", name, email };
  if (db.prepare("SELECT id FROM users WHERE email = ?").get(email))
    return { error: "An account with this email already exists.", name, email };

  const hash = await bcrypt.hash(password, 10);
  let id: number;
  try {
    const res = db
      .prepare("INSERT INTO users (name, email, password_hash, timezone) VALUES (?, ?, ?, ?)")
      .run(name, email, hash, cleanTimezone(form.get("timezone")));
    id = Number(res.lastInsertRowid);
  } catch (e) {
    // Two sign-ups with the same email at the same moment: the database refuses the second one.
    if (isUniqueViolation(e)) return { error: "An account with this email already exists.", name, email };
    throw e;
  }
  await createSession(id);
  redirect("/dashboard");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as User | undefined;
  // Always run a bcrypt comparison, even for unknown emails, so timing doesn't reveal which accounts exist.
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_BCRYPT_HASH);
  if (!user || !ok) return { error: "Incorrect email or password.", email };
  // Auto-detect: remember the browser's zone, unless the user chose one manually in Settings.
  const tz = cleanTimezone(form.get("timezone"));
  if (tz) db.prepare("UPDATE users SET timezone = ? WHERE id = ? AND timezone_manual = 0").run(tz, user.id);
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
