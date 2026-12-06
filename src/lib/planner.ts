import type { Task } from "./db";

export type Block = { task: Task; start: string; end: string; reason: string };
export type Plan = {
  blocks: Block[];
  overflow: { task: Task; reason: string }[];
  usedMinutes: number;
  availableMinutes: number;
};

export const DEFAULT_MIN = 30;
// Break length between tasks: whole minutes 0-15, default 5. Same rule as breaks.ts.
const DEFAULT_BREAK = 5;
function safeBreak(v: unknown): number {
  return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 15 ? v : DEFAULT_BREAK;
}
const PRI_W: Record<number, number> = { 1: 30, 2: 20, 3: 10 };

function dayDiff(a: string, b: string) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
}

export function score(t: Task, today: string) {
  let s = PRI_W[t.priority] ?? 20;
  let reason: string;
  if (t.due_date) {
    const d = dayDiff(t.due_date, today);
    if (d < 0) { s += 50 + Math.min(-d, 10) * 2; reason = `Overdue by ${-d} day${-d === 1 ? "" : "s"}`; }
    else if (d === 0) { s += 40; reason = "Due today"; }
    else if (d <= 3) { s += 25; reason = `Due in ${d} day${d === 1 ? "" : "s"}`; }
    else if (d <= 7) { s += 10; reason = `Due in ${d} days`; }
    else reason = `Due ${t.due_date}`;
  } else reason = "No deadline";
  if (t.priority === 1) reason += " · high priority";
  return { s, reason };
}

const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

// Minutes since midnight "now" in the given IANA zone; falls back to the server's clock if no/invalid zone.
function minutesIn(now: Date, tz?: string | null): number {
  if (tz) {
    try {
      const p = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
      const h = Number(p.find((x) => x.type === "hour")?.value);
      const m = Number(p.find((x) => x.type === "minute")?.value);
      if (Number.isFinite(h) && Number.isFinite(m)) return (h % 24) * 60 + m;
    } catch {
      // invalid zone: use server time below
    }
  }
  return now.getHours() * 60 + now.getMinutes();
}

export function parseWindow(start?: unknown, hours?: unknown, now = new Date(), tz?: string | null) {
  let startMin: number;
  const m = /^(\d{2}):(\d{2})$/.exec(String(start ?? ""));
  if (m && Number(m[1]) < 24 && Number(m[2]) < 60) startMin = Number(m[1]) * 60 + Number(m[2]);
  else {
    const n = minutesIn(now, tz);
    startMin = n < 360 || n > 1260 ? 540 : Math.ceil(n / 15) * 15;
  }
  const h = Number(hours);
  const hrs = Number.isFinite(h) && h >= 1 && h <= 12 ? h : 4;
  const availableMinutes = Math.min(Math.round(hrs * 60), 1440 - startMin);
  return { startMin, hours: hrs, availableMinutes, startStr: fmt(startMin) };
}

export function buildPlan(tasks: Task[], o: { today: string; startMin: number; availableMinutes: number; breakMinutes?: number }): Plan {
  const breakLen = safeBreak(o.breakMinutes);
  const open = tasks
    .filter((t) => t.status === "todo")
    .map((t) => ({ t, ...score(t, o.today) }))
    .sort((a, b) => b.s - a.s || (a.t.est_minutes ?? DEFAULT_MIN) - (b.t.est_minutes ?? DEFAULT_MIN) || a.t.id - b.t.id);
  const end = o.startMin + o.availableMinutes;
  let cursor = o.startMin;
  const blocks: Block[] = [];
  const overflow: Plan["overflow"] = [];
  for (const { t, reason } of open) {
    const dur = t.est_minutes ?? DEFAULT_MIN;
    const gap = blocks.length ? breakLen : 0;
    if (cursor + gap + dur <= end) {
      cursor += gap;
      blocks.push({ task: t, start: fmt(cursor), end: fmt(cursor + dur), reason });
      cursor += dur;
    } else overflow.push({ task: t, reason });
  }
  return { blocks, overflow, usedMinutes: cursor - o.startMin, availableMinutes: o.availableMinutes };
}
