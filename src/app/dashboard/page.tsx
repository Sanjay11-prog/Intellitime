import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { logout } from "../actions";

export default async function Dashboard() {
  const user = await getUser();
  if (!user) redirect("/login");
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 p-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Hello, {user.name}</h1>
        <form action={logout}>
          <button className="rounded-lg border border-white/15 px-3 py-1.5 text-sm">Log out</button>
        </form>
      </header>
      <p className="mt-6 text-white/60">Your dashboard is ready. Tasks arrive in the next step.</p>
    </main>
  );
}
