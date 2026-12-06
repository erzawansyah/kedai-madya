"use server";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { approveChangeset, discardChangeset, removeChange, ContentError } from "@/lib/content/changesets";
import { PREVIEW_COOKIE } from "@/lib/preview";
import { reader, goWith } from "@/components/admin/kit";

const msgOf = (e: unknown) => (e instanceof ContentError ? e.message : "Gagal memproses. Coba lagi, atau periksa isi perubahannya.");

async function clearPreview(id: string) {
  const c = await cookies();
  if (c.get(PREVIEW_COOKIE)?.value === id) c.delete(PREVIEW_COOKIE);
}

export async function approve(fd: FormData) {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  let err: string | null = null, conflict = false;
  try { await approveChangeset(id, user.id, f.str("snap")); await clearPreview(id); }
  catch (e) {
    if (!(e instanceof ContentError)) console.error("[approve]", (e as Error).message);
    err = msgOf(e);
    conflict = e instanceof ContentError && e.status === 409;
  }
  if (err) goWith(`/admin/perubahan/${id}${conflict ? "?stale=1" : ""}`, err, "err");
  goWith(`/admin/perubahan/${id}`, "Disetujui. Perubahan sudah tayang di situs.");
}

export async function discard(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  let err: string | null = null;
  try { await discardChangeset(id, user.id); await clearPreview(id); } catch (e) { err = msgOf(e); }
  if (err) goWith(`/admin/perubahan/${id}`, err, "err");
  goWith("/admin/perubahan", "Usulan ditolak. Tidak ada yang berubah di situs.");
}

export async function dropChange(fd: FormData) {
  await requireUser();
  const f = reader(fd);
  const cs = f.str("cs");
  let err: string | null = null;
  try { await removeChange(f.str("changeId")); } catch (e) { err = msgOf(e); }
  if (err) goWith(`/admin/perubahan/${cs}`, err, "err");
  goWith(`/admin/perubahan/${cs}`, "Satu perubahan dibuang dari usulan ini.");
}
