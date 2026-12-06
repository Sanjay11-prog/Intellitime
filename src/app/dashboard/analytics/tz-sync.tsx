"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { setTimezone } from "../../tz-actions";

// Saves the browser's time zone once (and again only if it changes), then refreshes the page.
export default function TzSync({ current }: { current: string | null }) {
  const router = useRouter();
  useEffect(() => {
    let tz: string | undefined;
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { tz = undefined; }
    if (!tz || tz === current) return;
    setTimezone(tz).then((ok) => { if (ok) router.refresh(); }).catch(() => {});
  }, [current, router]);
  return null;
}
