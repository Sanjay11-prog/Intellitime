import Link from "next/link";
import { logout } from "../actions";
import TzSync from "./tz-sync";

type Active = "tasks" | "calendar" | "planner" | "analytics" | "settings";

export default function Nav({
  user,
  active,
}: {
  user: { name: string; timezone: string | null; timezone_manual: number };
  active: Active;
}) {
  const tab = (on: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm ${on ? "bg-white/10 text-white" : "text-white/50 hover:text-white"}`;
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <TzSync current={user.timezone} manual={user.timezone_manual === 1} />
      <div>
        <h1 className="text-2xl font-semibold">Hello, {user.name}</h1>
        <nav className="mt-3 flex flex-wrap gap-1">
          <Link href="/dashboard" className={tab(active === "tasks")}>Tasks</Link>
          <Link href="/dashboard/calendar" className={tab(active === "calendar")}>Calendar</Link>
          <Link href="/dashboard/planner" className={tab(active === "planner")}>Planner</Link>
          <Link href="/dashboard/analytics" className={tab(active === "analytics")}>Analytics</Link>
          <Link href="/dashboard/settings" className={tab(active === "settings")}>Settings</Link>
        </nav>
      </div>
      <form action={logout}>
        <button className="rounded-lg border border-white/15 px-3 py-1.5 text-sm">Log out</button>
      </form>
    </header>
  );
}
