"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { setTimezone } from "../tz-actions";

// Keeps the saved time zone in step with the browser, on every dashboard page, unless the user chose
// a zone manually in Settings. Refreshes the page once if the saved zone changed.
export default function TzSync({ current, manual }: { current: string | null; manual: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (manual) return;
    let tz: string | undefined;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { tz = undefined; }
    if (!tz || tz === current) return;
    setTimezone(tz).then((ok) => { if (ok) router.refresh(); }).catch(() => {});
  }, [current, manual, router]);
  return null;
}
