"use server";
import { redirect } from "next/navigation";
import { checkLogin, createSession, safeNextPath } from "@/lib/auth";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const username = String(form.get("username") ?? "");
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Isi username dan password." };
  const r = await checkLogin(username, password);
  if ("error" in r) return { error: r.error };
  await createSession(r.user.id);
  redirect(safeNextPath(form.get("next")));
}
