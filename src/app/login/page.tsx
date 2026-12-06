import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { login } from "../actions";
import AuthForm from "../auth-form";

export default async function Page() {
  if (await getUser()) redirect("/dashboard");
  return <AuthForm mode="login" action={login} />;
}
