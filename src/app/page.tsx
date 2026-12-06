import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <h1 className="text-5xl font-bold tracking-tight">
        Intelli<span className="text-cyan-400">Time</span>
      </h1>
      <p className="max-w-md text-white/60">AI-powered intelligent time management. Plan smarter, finish sooner.</p>
      <div className="flex gap-3">
        <Link href="/register" className="rounded-lg bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-black">Get started</Link>
        <Link href="/login" className="rounded-lg border border-white/15 px-5 py-2.5 text-sm">Log in</Link>
      </div>
    </main>
  );
}
