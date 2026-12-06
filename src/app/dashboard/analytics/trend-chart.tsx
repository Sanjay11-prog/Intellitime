"use client";

import { useState } from "react";
import { DAILY_MAX_DAYS, formatShortDate, groupDaily, niceScale, pickLabelIndexes, type Bucket, type DayPoint } from "@/lib/chart";

const MAX_X_LABELS = 6;

const rangeText = (b: Bucket) =>
  b.from === b.to ? formatShortDate(b.from) : `${formatShortDate(b.from)} to ${formatShortDate(b.to)}`;
const describe = (b: Bucket) => `${rangeText(b)}: ${b.completed} completed, ${b.created} created`;

// Draws the created-vs-completed chart from the daily numbers analyze() already worked out.
// It only reshapes them (axis, labels, weekly grouping); it never changes the totals.
export default function TrendChart({ daily }: { daily: DayPoint[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const buckets = groupDaily(daily);
  const weekly = daily.length > DAILY_MAX_DAYS;
  const totalCreated = buckets.reduce((s, b) => s + b.created, 0);
  const totalCompleted = buckets.reduce((s, b) => s + b.completed, 0);

  if (totalCreated + totalCompleted === 0) {
    return (
      <div data-testid="trend" className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-white/50">
        No tasks were created or completed in this period, so there is nothing to chart yet.
      </div>
    );
  }

  const scale = niceScale(Math.max(0, ...buckets.flatMap((b) => [b.created, b.completed])));
  const shown = new Set(pickLabelIndexes(buckets.length, MAX_X_LABELS));
  const showValues = buckets.length <= 10;
  const selected = sel !== null ? (buckets[sel] ?? null) : null;
  const pct = (v: number) => `${(v / scale.max) * 100}%`;

  return (
    <div data-testid="trend" className="space-y-2">
      <div
        role="group"
        aria-label={`Tasks created and completed per ${weekly ? "week" : "day"}. ${totalCompleted} completed and ${totalCreated} created in total.`}
        className="rounded-xl border border-white/10 glass p-3 pt-6"
      >
        <div className="flex gap-2">
          <div className="relative h-40 w-7 shrink-0" aria-hidden="true">
            {scale.ticks.map((t) => (
              <span key={t} style={{ bottom: pct(t) }} className="absolute right-0 translate-y-1/2 text-[10px] leading-none text-white/40">{t}</span>
            ))}
          </div>
          <div className="relative h-40 min-w-0 flex-1">
            {scale.ticks.map((t) => (
              <div key={t} style={{ bottom: pct(t) }} aria-hidden="true" className={`absolute inset-x-0 border-t ${t === 0 ? "border-white/25" : "border-white/10"}`} />
            ))}
            <div className="absolute inset-0 flex items-end gap-px sm:gap-1">
              {buckets.map((b, i) => (
                <button
                  key={b.key}
                  type="button"
                  aria-label={describe(b)}
                  aria-pressed={sel === i}
                  onClick={() => setSel(sel === i ? null : i)}
                  onMouseEnter={() => setSel(i)}
                  onFocus={() => setSel(i)}
                  className={`flex h-full min-w-0 flex-1 items-end justify-center gap-px rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold ${sel === i ? "bg-white/10" : "hover:bg-white/5"}`}
                >
                  <span className="flex h-full w-full max-w-5 items-end" aria-hidden="true">
                    <span style={{ height: pct(b.completed), minHeight: b.completed > 0 ? 2 : 0 }} className="relative w-full rounded-t bg-gold">
                      {showValues && b.completed > 0 && <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[10px] leading-none text-gold-light">{b.completed}</span>}
                    </span>
                  </span>
                  <span className="flex h-full w-full max-w-5 items-end" aria-hidden="true">
                    <span style={{ height: pct(b.created), minHeight: b.created > 0 ? 2 : 0 }} className="relative w-full rounded-t bg-white/30">
                      {showValues && b.created > 0 && <span className="absolute -top-3.5 left-1/2 -translate-x-1/2 text-[10px] leading-none text-white/60">{b.created}</span>}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="ml-9 mt-1 flex gap-px sm:gap-1" aria-hidden="true">
          {buckets.map((b, i) => (
            <div key={b.key} className="relative h-4 min-w-0 flex-1">
              {shown.has(i) && <span className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap text-[10px] text-white/40">{formatShortDate(b.from)}</span>}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-white/40">
        <span><span className="text-gold-light">■</span> completed &nbsp;<span className="text-white/40">■</span> created</span>
        {weekly && <span>Each bar group is one week, because this range is longer than {DAILY_MAX_DAYS} days.</span>}
      </div>

      <p aria-live="polite" className="min-h-5 text-sm text-white/70">
        {selected ? describe(selected) : "Tap or hover a bar to see its numbers."}
      </p>

      <details className="rounded-xl border border-white/10 glass text-sm">
        <summary className="cursor-pointer p-3 text-white/60">View as table</summary>
        <div className="max-h-64 overflow-auto border-t border-white/10">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-white/40 [&_th]:sticky [&_th]:top-0 [&_th]:bg-wine">
              <tr><th className="p-3 font-normal">{weekly ? "Week" : "Day"}</th><th className="p-3 font-normal">Completed</th><th className="p-3 font-normal">Created</th></tr>
            </thead>
            <tbody>
              {buckets.map((b) => (
                <tr key={b.key} className="border-t border-white/10">
                  <td className="p-3">{rangeText(b)}</td><td className="p-3">{b.completed}</td><td className="p-3">{b.created}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}