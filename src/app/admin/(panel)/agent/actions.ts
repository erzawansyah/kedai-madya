"use server";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { and, count, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { createApiToken, requireUser } from "@/lib/auth";

export type CreateTokenState = { token?: string; name?: string; error?: string };

const MAX_ACTIVE = 20;
const nameSchema = z.string().trim().min(2, "Nama minimal 2 huruf.").max(60, "Nama maksimal 60 huruf.");

/** Create a personal access token. The secret is returned once and never stored in plain text. */
export async function createToken(_prev: CreateTokenState, form: FormData): Promise<CreateTokenState> {
  const user = await requireUser();
  const parsed = nameSchema.safeParse(form.get("name") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const [{ n }] = await db.select({ n: count() }).from(s.apiTokens)
    .where(and(eq(s.apiTokens.userId, user.id), eq(s.apiTokens.kind, "personal"), isNull(s.apiTokens.revokedAt)));
  if (n >= MAX_ACTIVE) return { error: `Maksimal ${MAX_ACTIVE} token aktif. Cabut token yang tidak dipakai dulu.` };
  const t = await createApiToken(user.id, parsed.data, { kind: "personal" });
  refresh(); // show the new row in the token list without losing the one-time secret on screen
  return { token: t.token, name: parsed.data };
}

const idSchema = z.string().uuid();

/** Revoke a personal token or an OAuth connection. Owners may revoke anyone's; editors only their own. */
export async function revokeToken(form: FormData) {
  const user = await requireUser();
  const id = idSchema.safeParse(form.get("id"));
  if (!id.success) redirect("/admin/agent?status=gagal");
  const row = (await db.select().from(s.apiTokens).where(eq(s.apiTokens.id, id.data)).limit(1))[0];
  if (!row || (row.userId !== user.id && user.role !== "owner")) redirect("/admin/agent?status=gagal");
  await db.update(s.apiTokens).set({ revokedAt: new Date() }).where(and(eq(s.apiTokens.id, row.id), isNull(s.apiTokens.revokedAt)));
  redirect(`/admin/agent?status=${row.kind === "oauth" ? "app-dicabut" : "token-dicabut"}#${row.kind === "oauth" ? "aplikasi" : "token"}`);
}
