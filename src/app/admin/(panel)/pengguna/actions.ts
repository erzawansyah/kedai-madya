"use server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireUser, hashPassword, revokeAllAccess } from "@/lib/auth";
import { reader, toState, okState, goWith, fail } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";

type UserRow = typeof s.users.$inferSelect;
/** Never store password hashes in revisions. */
const safe = (u: UserRow | undefined) => (u ? { id: u.id, username: u.username, name: u.name, role: u.role, disabled: u.disabled } : null);

const password = z.string().min(10, "Password minimal 10 karakter.").max(200, "Password terlalu panjang.");
const newUser = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,32}$/, "Username 3-32 karakter: huruf kecil, angka, titik, minus, garis bawah."),
  name: z.string().trim().min(1, "Nama wajib diisi.").max(80, "Nama maksimal 80 karakter."),
  role: z.enum(["owner", "editor"], { error: "Pilih peran." }),
  password,
});

/** SQL condition: removing owner rights from row `id` still leaves another active owner.
 * Used inside the UPDATE itself so the check and the write are one atomic statement (no race
 * between two owners demoting/disabling each other at the same time). */
const anotherActiveOwner = (id: string) =>
  sql`exists (select 1 from ${s.users} o where o.role = 'owner' and o.disabled = 0 and o.id <> ${id})`;

async function getRow(id: string) {
  return (await db.select().from(s.users).where(eq(s.users.id, id)).limit(1))[0];
}

export async function createUser(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("owner");
  const f = reader(fd);
  try {
    const r = newUser.safeParse({ username: f.str("username"), name: f.str("name"), role: f.str("role"), password: f.raw("password") });
    if (!r.success) fail(r.error.issues[0].message);
    if (f.raw("password") !== f.raw("password2")) fail("Konfirmasi password tidak sama.");
    const exists = (await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.username, r.data.username)).limit(1))[0];
    if (exists) fail("Username itu sudah dipakai.");
    const id = crypto.randomUUID();
    await db.insert(s.users).values({ id, username: r.data.username, name: r.data.name, role: r.data.role, passwordHash: await hashPassword(r.data.password) });
    await db.insert(s.revisions).values({ entity: "user", entityId: id, op: "create", before: null, after: safe(await getRow(id)), userId: me.id });
  } catch (e) { return toState(e); }
  goWith("/admin/pengguna", "Pengguna baru dibuat. Beri tahu username dan password-nya secara langsung, jangan lewat grup.");
}

export async function resetPassword(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("owner");
  const f = reader(fd);
  try {
    const id = f.str("id");
    const row = await getRow(id);
    if (!row) fail("Pengguna tidak ditemukan.");
    const r = password.safeParse(f.raw("password"));
    if (!r.success) fail(r.error.issues[0].message);
    await db.update(s.users).set({ passwordHash: await hashPassword(r.data) }).where(eq(s.users.id, id));
    // Sign the user out everywhere and revoke their API/OAuth tokens (keep the owner's own current session).
    await revokeAllAccess(id, id === me.id);
    await db.insert(s.revisions).values({ entity: "user", entityId: id, op: "update", before: safe(row), after: { ...safe(row), password: "(diganti)" }, userId: me.id });
  } catch (e) { return toState(e); }
  return okState("Password diganti.");
}

export async function setRole(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireUser("owner");
  const f = reader(fd);
  try {
    const id = f.str("id");
    const role = f.str("role");
    if (role !== "owner" && role !== "editor") fail("Peran tidak dikenal.");
    const row = await getRow(id);
    if (!row) fail("Pengguna tidak ditemukan.");
    if (row.role === role) return okState("Tidak ada yang berubah.");
    const demote = row.role === "owner" && role === "editor";
    const changed = await db.update(s.users).set({ role: role as "owner" | "editor" })
      .where(demote ? and(eq(s.users.id, id), anotherActiveOwner(id)) : eq(s.users.id, id)).returning({ id: s.users.id });
    if (!changed.length) fail(demote ? "Harus ada minimal satu pemilik aktif." : "Pengguna tidak ditemukan.");
    await db.insert(s.revisions).values({ entity: "user", entityId: id, op: "update", before: safe(row), after: safe(await getRow(id)), userId: me.id });
  } catch (e) { return toState(e); }
  goWith("/admin/pengguna", "Peran diubah.");
}

export async function toggleDisabled(fd: FormData) {
  const me = await requireUser("owner");
  const id = reader(fd).str("id");
  const row = await getRow(id);
  if (!row) goWith("/admin/pengguna", "Pengguna tidak ditemukan.", "err");
  if (id === me.id) goWith("/admin/pengguna", "Kamu tidak bisa menonaktifkan akunmu sendiri.", "err");
  const disable = !row.disabled;
  // Conditional update: disabling an owner only succeeds while another active owner exists (atomic).
  const changed = await db.update(s.users).set({ disabled: disable })
    .where(disable ? and(eq(s.users.id, id), sql`(${s.users.role} <> 'owner' or ${anotherActiveOwner(id)})`) : eq(s.users.id, id))
    .returning({ id: s.users.id });
  if (!changed.length) goWith("/admin/pengguna", disable && row.role === "owner" ? "Harus ada minimal satu pemilik aktif." : "Pengguna tidak ditemukan.", "err");
  if (disable) await revokeAllAccess(id);
  await db.insert(s.revisions).values({ entity: "user", entityId: id, op: "update", before: safe(row), after: safe(await getRow(id)), userId: me.id });
  goWith("/admin/pengguna", disable ? `${row.name} dinonaktifkan, dikeluarkan dari semua perangkat, dan semua token agent-nya dicabut.` : `${row.name} aktif lagi.`);
}
