"use client";
import { useActionState } from "react";
import { askAI, type AdviceState } from "../../planner-actions";

export default function AdviceBox({ start, hours }: { start: string; hours: number }) {
  const [state, action, pending] = useActionState<AdviceState, FormData>(askAI, {});
  return (
    <form action={action} className="space-y-3 rounded-2xl border border-violet-400/30 bg-violet-400/5 p-4">
      <input type="hidden" name="start" value={start} />
      <input type="hidden" name="hours" value={hours} />
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium text-violet-300">AI coach</h2>
        <button disabled={pending} className="rounded-lg bg-violet-400 px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-60">
          {pending ? "Thinking…" : "Get AI advice"}
        </button>
      </div>
      {state.advice && <p className="whitespace-pre-wrap text-sm text-white/80" data-testid="advice">{state.advice}</p>}
      {state.error && <p className="text-sm text-red-300" data-testid="advice-error">{state.error}</p>}
      <p className="text-xs text-white/40">Sends only task titles, priorities, due dates and time estimates to Google Gemini. Notes are never sent.</p>
    </form>
  );
}
