"use server";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { saveMedia, UPLOAD_DIR } from "@/lib/media";
import { reader, toState, goWith, fail } from "@/components/admin/kit";
import { mediaRefs } from "@/components/admin/media";
import type { FormState } from "@/components/admin/types";

const aiAlt = (alt: string, ai: boolean) => (ai && alt && !/^ilustrasi:/i.test(alt) ? `Ilustrasi: ${alt}` : alt);

export async function uploadMedia(_: FormState, fd: FormData): Promise<FormState> {
  await requireUser();
  const f = reader(fd);
  let n = 0;
  try {
    const files = f.files("files");
    if (!files.length) fail("Pilih minimal satu gambar.");
    const ai = f.bool("aiGenerated");
    const alt = aiAlt(f.str("alt").slice(0, 300), ai);
    for (const file of files) {
      await saveMedia(new Uint8Array(await file.arrayBuffer()), { alt, aiGenerated: ai, credit: f.opt("credit") });
      n++;
    }
  } catch (e) {
    const st = toState(e);
    return n ? { ...st, error: `${n} gambar terunggah, sisanya gagal: ${st.error}` } : st;
  }
  goWith("/admin/media", n === 1 ? "Gambar terunggah." : `${n} gambar terunggah.`);
}

export async function saveMediaInfo(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  try {
    const before = (await db.select().from(s.media).where(eq(s.media.id, id)).limit(1))[0];
    if (!before) fail("Media tidak ditemukan.");
    const ai = f.bool("aiGenerated");
    const alt = aiAlt(f.str("alt"), ai);
    if (alt.length > 300) fail("Teks alt: maksimal 300 karakter.");
    const credit = f.opt("credit");
    if (credit && credit.length > 200) fail("Kredit: maksimal 200 karakter.");
    await db.update(s.media).set({ alt, aiGenerated: ai, credit }).where(eq(s.media.id, id));
    const after = (await db.select().from(s.media).where(eq(s.media.id, id)).limit(1))[0];
    await db.insert(s.revisions).values({ entity: "media", entityId: id, op: "update", before, after, userId: user.id });
  } catch (e) { return toState(e); }
  goWith(`/admin/media/${id}`, "Info gambar disimpan.");
}

export async function deleteMedia(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  const row = (await db.select().from(s.media).where(eq(s.media.id, id)).limit(1))[0];
  if (!row) goWith("/admin/media", "Media sudah tidak ada.", "err");
  const refs = await mediaRefs(id);
  if (refs.length) goWith(`/admin/media/${id}`, "Gambar ini masih dipakai, jadi belum bisa dihapus.", "err");
  await db.delete(s.media).where(eq(s.media.id, id));
  await db.insert(s.revisions).values({ entity: "media", entityId: id, op: "delete", before: row, after: null, userId: user.id });
  const abs = path.resolve(UPLOAD_DIR, ...row.path.split("/"));
  if (abs.startsWith(UPLOAD_DIR + path.sep)) await unlink(abs).catch(() => {});
  goWith("/admin/media", "Gambar dihapus.");
}
