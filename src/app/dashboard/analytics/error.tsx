"use client";

import Link from "next/link";
import { useEffect } from "react";

// Shown if the Analytics page fails to load. Users see a plain message only;
// the technical details go to the browser console and the server log.
export default function AnalyticsError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    typeof error === "object" && error !== null && "digest" in error && typeof (error as { digest: unknown }).digest === "string"
      ? (error as { digest: string }).digest
      : null;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 p-6 sm:p-8">
      <div role="alert" className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
        <h1 className="text-lg font-semibold">We couldn&apos;t load your analytics</h1>
        <p className="text-sm text-white/60">
          Something went wrong on our side. Your tasks are safe. Please try again, and if it keeps happening, go back to your dashboard.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" onClick={() => retry()} className="rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-black">
            Try again
          </button>
          <Link href="/dashboard" className="rounded-lg border border-white/15 px-4 py-2 text-sm">
            Back to dashboard
          </Link>
        </div>
        {digest && <p className="text-xs text-white/30">Reference: {digest}</p>}
      </div>
    </main>
  );
}