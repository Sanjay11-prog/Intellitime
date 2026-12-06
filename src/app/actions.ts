"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db, type User } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";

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
  const res = db
    .prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")
    .run(name, email, hash);
  await createSession(Number(res.lastInsertRowid));
  redirect("/dashboard");
}

export async function login(_: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as User | undefined;
  if (!user || !(await bcrypt.compare(password, user.password_hash)))
    return { error: "Incorrect email or password.", email };
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
