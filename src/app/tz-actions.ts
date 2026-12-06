"use server";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { isValidTimezone } from "@/lib/analytics";

// Saves the browser's IANA time zone (e.g. "Asia/Kolkata") for the signed-in user.
export async function setTimezone(tz: string): Promise<boolean> {
  const u = await getUser();
  if (!u) return false;
  if (typeof tz !== "string" || tz.length === 0 || tz.length > 64 || !isValidTimezone(tz)) return false;
  db.prepare("UPDATE users SET timezone = ? WHERE id = ?").run(tz, u.id);
  return true;
}
