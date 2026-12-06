// Phase 7: pure helpers for the Analytics trend chart.
// No database access, no dates from the server clock, no AI. They only reshape the
// "daily" list that analyze() already produces, so totals never change.

export type DayPoint = { date: string; created: number; completed: number };
export type Bucket = { key: string; label: string; from: string; to: string; created: number; completed: number };

// Up to this many days we show one bar group per day. Longer ranges are grouped by week.
export const DAILY_MAX_DAYS = 31;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-12-06" -> "6 Dec". Plain string work, so no time zone can shift the date.
export function formatShortDate(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const month = MONTHS[Number(m[2]) - 1];
  return month ? `${Number(m[3])} ${month}` : ymd;
}

export function groupDaily(daily: DayPoint[]): Bucket[] {
  if (daily.length <= DAILY_MAX_DAYS) {
    return daily.map((d) => ({
      key: d.date, label: formatShortDate(d.date), from: d.date, to: d.date, created: d.created, completed: d.completed,
    }));
  }
  const buckets: Bucket[] = [];
  for (let i = 0; i < daily.length; i += 7) {
    const chunk = daily.slice(i, i + 7);
    const from = chunk[0].date;
    const to = chunk[chunk.length - 1].date;
    buckets.push({
      key: from,
      label: from === to ? formatShortDate(from) : `${formatShortDate(from)} \u2013 ${formatShortDate(to)}`,
      from, to,
      created: chunk.reduce((s, d) => s + d.created, 0),
      completed: chunk.reduce((s, d) => s + d.completed, 0),
    });
  }
  return buckets;
}

// Picks a tidy Y-axis for whole-number counts: at most 4 steps, starting at 0.
export function niceScale(maxValue: number): { max: number; ticks: number[] } {
  const top = Math.max(1, Math.ceil(Number.isFinite(maxValue) ? maxValue : 1));
  let step = 1;
  let power = 1;
  outer: for (;;) {
    for (const f of [1, 2, 5]) {
      step = f * power;
      if (Math.ceil(top / step) <= 4) break outer;
    }
    power *= 10;
  }
  const max = Math.ceil(top / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= max; v += step) ticks.push(v);
  return { max, ticks };
}

// Which X-axis labels to show so they never crowd. Always includes the first and last.
export function pickLabelIndexes(count: number, maxLabels: number): number[] {
  if (count <= 0) return [];
  if (count <= maxLabels || maxLabels < 2) return count <= maxLabels ? Array.from({ length: count }, (_, i) => i) : [0];
  const step = Math.ceil((count - 1) / (maxLabels - 1));
  const picked: number[] = [];
  for (let i = 0; i < count; i += step) picked.push(i);
  const last = count - 1;
  if (picked[picked.length - 1] !== last) {
    if (last - picked[picked.length - 1] < step / 2 && picked.length > 1) picked.pop();
    picked.push(last);
  }
  return picked;
}