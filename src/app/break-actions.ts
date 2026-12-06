"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { cleanBreakMinutes } from "@/lib/breaks";

// The user chose a break length (whole minutes, 0-15) in Settings.
export async function saveBreakMinutes(form: FormData) {
  const u = await getUser();
  if (!u) redirect("/login");
  const minutes = cleanBreakMinutes(form.get("break_minutes"));
  if (minutes === null) redirect("/dashboard/settings?error=breaks");
  db.prepare("UPDATE users SET break_minutes = ? WHERE id = ?").run(minutes, u.id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/settings?saved=breaks");
}