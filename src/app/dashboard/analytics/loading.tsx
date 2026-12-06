// Shown while the Analytics page is being prepared on the server.
export default function Loading() {
  return (
    <main role="status" aria-busy="true" className="mx-auto w-full max-w-3xl flex-1 space-y-6 p-6 sm:p-8">
      <span className="sr-only">Loading your analytics...</span>
      <div className="h-24 animate-pulse rounded-2xl border border-white/10 bg-white/[0.03]" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-white/10 bg-white/[0.03]" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl border border-white/10 bg-white/[0.03]" />
        ))}
      </div>
      <div className="h-56 animate-pulse rounded-xl border border-white/10 bg-white/[0.03]" />
    </main>
  );
}