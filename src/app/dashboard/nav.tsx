import Link from "next/link";
import { logout } from "../actions";

export default function Nav({ name, active }: { name: string; active: "tasks" | "calendar" | "planner" | "analytics" }) {
  const tab = (on: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm ${on ? "bg-white/10 text-white" : "text-white/50 hover:text-white"}`;
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold">Hello, {name}</h1>
        <nav className="mt-3 flex flex-wrap gap-1">
          <Link href="/dashboard" className={tab(active === "tasks")}>Tasks</Link>
          <Link href="/dashboard/calendar" className={tab(active === "calendar")}>Calendar</Link>
          <Link href="/dashboard/planner" className={tab(active === "planner")}>Planner</Link>
          <Link href="/dashboard/analytics" className={tab(active === "analytics")}>Analytics</Link>
        </nav>
      </div>
      <form action={logout}>
        <button className="rounded-lg border border-white/15 px-3 py-1.5 text-sm">Log out</button>
      </form>
    </header>
  );
}
