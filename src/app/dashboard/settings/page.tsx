import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { todayIn } from "@/lib/analytics";
import { listTimezones, isStorableTimezone } from "@/lib/timezones";
import Nav from "../nav";
import { saveTimezone, resetTimezoneToAuto } from "../../tz-actions";
import { saveBreakMinutes } from "../../break-actions";

const field = "rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-gold";

function timeNow(tz: string | null) {
  try {
    return new Date().toLocaleTimeString("en-GB", { ...(tz ? { timeZone: tz } : {}), hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const tz = user.timezone && isStorableTimezone(user.timezone) ? user.timezone : null;
  const manual = user.timezone_manual === 1;
  const zones = listTimezones();
  if (tz && !zones.includes(tz)) zones.unshift(tz);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-6 sm:p-8">
      <Nav user={user} active="settings" />

      {sp.saved === "breaks" && <p className="text-sm text-emerald-300" role="status" data-testid="break-saved">Break length saved. The planner will use it.</p>}
      {sp.error === "breaks" && <p className="text-sm text-red-300" role="alert">Break length must be a whole number from 0 to 15.</p>}

      {sp.saved === "manual" && <p className="text-sm text-emerald-300" role="status" data-testid="tz-saved">Time zone saved. It will stay as you set it.</p>}
      {sp.saved === "auto" && <p className="text-sm text-emerald-300" role="status" data-testid="tz-saved">Automatic detection is on. Your browser&apos;s time zone will be used.</p>}
      {sp.error === "1" && <p className="text-sm text-red-300" role="alert">That time zone wasn&apos;t valid. Please pick one from the list.</p>}

      <section className="space-y-4 rounded-2xl border border-white/10 glass p-4">
        <div>
          <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">Time zone</h2>
          <p className="mt-1 text-sm text-white/60">
            Decides what counts as &ldquo;today&rdquo;, what is overdue, and which day your completed tasks belong to.
          </p>
        </div>
        <dl className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
          <div><dt className="text-xs text-white/40">Current zone</dt><dd data-testid="tz-current">{tz ?? "Not detected yet"}</dd></div>
          <div><dt className="text-xs text-white/40">Mode</dt><dd data-testid="tz-mode">{manual ? "Set by you" : "Automatic (follows your browser)"}</dd></div>
          <div><dt className="text-xs text-white/40">Right now there</dt><dd>{todayIn(tz)} {timeNow(tz)}</dd></div>
        </dl>
        <form action={saveTimezone} className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-white/50">Choose a time zone
<select key={(tz ?? "none") + (manual ? "-m" : "-a")} name="timezone" defaultValue={tz ?? ""} className={`${field} mt-1 block max-w-full`}>              {!tz && <option value="" disabled>Select…</option>}
              {zones.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
          </label>
          <button className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-wine-ink">Save</button>
        </form>
        {manual && (
          <form action={resetTimezoneToAuto}>
            <button className="rounded-lg border border-white/15 px-3 py-1.5 text-sm">Use automatic detection again</button>
          </form>
        )}
      </section>
      <section className="space-y-4 rounded-2xl border border-white/10 glass p-4">
        <div>
          <h2 className="text-sm font-medium uppercase tracking-wide text-white/50">Breaks</h2>
          <p className="mt-1 text-sm text-white/60">How many minutes of rest the planner leaves between tasks. Choose a whole number from 0 to 15.</p>
        </div>
        <form action={saveBreakMinutes} className="flex flex-wrap items-end gap-3">
          <label className="text-xs text-white/50">Break length (minutes)
            <input key={user.break_minutes} type="number" name="break_minutes" min={0} max={15} step={1} required defaultValue={user.break_minutes} data-testid="break-input" className={`${field} mt-1 block w-28`} />
          </label>
          <button className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-wine-ink">Save</button>
        </form>
      </section>
    </main>
  );
}
