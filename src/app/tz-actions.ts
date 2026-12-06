"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { cleanTimezone } from "@/lib/timezones";

// Automatic: saves the browser's IANA zone. Refused (returns false) if the user chose a zone manually.
export async function setTimezone(tz: string): Promise<boolean> {
  const u = await getUser();
  if (!u) return false;
  const clean = cleanTimezone(tz);
  if (!clean) return false;
  const res = db.prepare("UPDATE users SET timezone = ? WHERE id = ? AND timezone_manual = 0").run(clean, u.id);
  return Number(res.changes) > 0;
}

// Manual: the user picked a zone in Settings. Auto-detect will no longer change it.
export async function saveTimezone(form: FormData) {
  const u = await getUser();
  if (!u) redirect("/login");
  const clean = cleanTimezone(form.get("timezone"));
  if (!clean) redirect("/dashboard/settings?error=1");
  db.prepare("UPDATE users SET timezone = ?, timezone_manual = 1 WHERE id = ?").run(clean, u.id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/settings?saved=manual");
}

// Go back to automatic detection; the next page load re-detects from the browser.
export async function resetTimezoneToAuto() {
  const u = await getUser();
  if (!u) redirect("/login");
  db.prepare("UPDATE users SET timezone_manual = 0 WHERE id = ?").run(u.id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/settings?saved=auto");
}
