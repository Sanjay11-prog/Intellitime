"use client";
import { useActionState } from "react";
import { askAI, type AdviceState } from "../../planner-actions";

export default function AdviceBox({ start, hours, split }: { start: string; hours: number; split?: boolean }) {
  const [state, action, pending] = useActionState<AdviceState, FormData>(askAI, {});
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-rose/30 bg-rose/5 p-4">
      <input type="hidden" name="start" value={start} />
      <input type="hidden" name="hours" value={hours} />
      {split && <input type="hidden" name="split" value="1" />}
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-rose">AI coach</h2>
        <button disabled={pending} className="rounded-lg bg-rose px-3 py-1.5 text-xs font-semibold text-wine-ink disabled:opacity-60">
          {pending ? "Thinking…" : "Get AI advice"}
        </button>
      </div>
      {state.advice && <p className="whitespace-pre-wrap text-sm text-white/80" data-testid="advice">{state.advice}</p>}
      {state.error && <p className="text-sm text-red-300" data-testid="advice-error">{state.error}</p>}
      <p className="text-xs text-white/40">Sends only task titles, priorities, due dates and time estimates to Google Gemini. Notes are never sent.</p>
    </form>
  );
}
