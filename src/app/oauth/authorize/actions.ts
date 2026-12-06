"use server";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { createAuthCode, redirectWith, validateAuthorize } from "@/lib/mcp/oauth";
import { originFromHeaders } from "@/lib/mcp/origin";
import { headers } from "next/headers";

const FIELDS = ["client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "scope", "resource", "response_type"] as const;

/** Consent decision. Re-validates the whole request: hidden fields are untrusted input. */
export async function decide(form: FormData) {
  const raw = Object.fromEntries(FIELDS.map((k) => [k, String(form.get(k) ?? "") || undefined]));
  const user = await getUser();
  if (!user) {
    const qs = new URLSearchParams(Object.entries(raw).filter((e): e is [string, string] => !!e[1])).toString();
    redirect(`/admin/masuk?next=${encodeURIComponent(`/oauth/authorize?${qs}`)}`);
  }
  const v = await validateAuthorize(raw, true);
  if (!v.ok) {
    if ("fatal" in v) redirect(`/oauth/authorize?${new URLSearchParams({ error: v.fatal })}`);
    redirect(redirectWith(v.redirectUri, { error: v.redirectError, error_description: v.description, state: v.state }));
  }
  const iss = originFromHeaders(await headers());
  if (form.get("decision") !== "allow") {
    redirect(redirectWith(v.params.redirectUri, { error: "access_denied", error_description: "Pengguna menolak akses", state: v.params.state, iss }));
  }
  const code = await createAuthCode(user.id, v.params);
  redirect(redirectWith(v.params.redirectUri, { code, state: v.params.state, iss }));
}
