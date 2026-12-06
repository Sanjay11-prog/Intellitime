import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db, type User } from "./db";
import { resolveSecret } from "./secret";

const COOKIE = "it_session";

let warned = false;
function secret() {
  const r = resolveSecret(process.env.AUTH_SECRET, process.env.NODE_ENV);
  if (r.warning && !warned) {
    warned = true;
    console.warn(`[intellitime] ${r.warning}`);
  }
  return new TextEncoder().encode(r.secret);
}

export async function createSession(userId: number) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export async function getUser(): Promise<Omit<User, "password_hash"> | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    const row = db.prepare("SELECT id, name, email, timezone, timezone_manual, break_minutes FROM users WHERE id = ?").get(Number(payload.uid));
    return (row as Omit<User, "password_hash">) ?? null;
  } catch {
    return null;
  }
}
