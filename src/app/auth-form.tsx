"use client";
import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import type { FormState } from "./actions";

type Props = {
  mode: "login" | "register";
  action: (s: FormState, f: FormData) => Promise<FormState>;
};

const input =
  "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm outline-none focus:border-cyan-400";

export default function AuthForm({ mode, action }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const isReg = mode === "register";
  // Fill in the browser's IANA time zone (e.g. "Asia/Kolkata") so the server can save it at login/sign-up.
  const tzRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try {
      if (tzRef.current) tzRef.current.value = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    } catch {
      // no time zone available: the server keeps whatever it has
    }
  }, []);
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <form action={formAction} className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-8">
        <h1 className="text-2xl font-semibold">{isReg ? "Create your account" : "Welcome back"}</h1>
        <input ref={tzRef} type="hidden" name="timezone" defaultValue="" />
        {isReg && <input name="name" defaultValue={state.name} placeholder="Full name" className={input} required />}
        <input name="email" type="email" defaultValue={state.email} placeholder="Email" className={input} required />
        <input name="password" type="password" placeholder="Password (min 8 characters)" className={input} required />
        {state.error && <p className="text-sm text-red-400">{state.error}</p>}
        <button disabled={pending} className="w-full rounded-lg bg-cyan-400 py-2.5 text-sm font-semibold text-black disabled:opacity-60">
          {pending ? "Please wait…" : isReg ? "Sign up" : "Log in"}
        </button>
        <p className="text-center text-sm text-white/60">
          {isReg ? "Already have an account? " : "New here? "}
          <Link href={isReg ? "/login" : "/register"} className="text-cyan-400">
            {isReg ? "Log in" : "Create an account"}
          </Link>
        </p>
      </form>
    </main>
  );
}
