"use server";
import { refresh } from "next/cache";
import { desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { saveMedia } from "@/lib/media";
import { reader, saveEntity, toState, okState, goWith, fail } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";

async function nextSort() {
  const r = await db.select({ sort: s.galleryItems.sort }).from(s.galleryItems).orderBy(desc(s.galleryItems.sort)).limit(1);
  return r[0] ? r[0].sort + 1 : 0;
}

export async function uploadGallery(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  let n = 0;
  try {
    const files = f.files("files");
    const caption = f.str("caption");
    if (!files.length) fail("Pilih minimal satu foto.");
    if (!caption) fail("Keterangan foto: wajib diisi. Tulis apa yang terlihat di foto.");
    let sort = await nextSort();
    for (const file of files) {
      const m = await saveMedia(new Uint8Array(await file.arrayBuffer()), { alt: caption, folder: "galeri", credit: f.opt("credit") });
      await saveEntity("galleryItem", "create", user.id, { mediaId: m.id, caption, sort: sort++ });
      n++;
    }
  } catch (e) {
    const st = toState(e);
    return n ? { ...st, error: `${n} foto terunggah, sisanya gagal: ${st.error}` } : st;
  }
  goWith("/admin/galeri", `${n} foto ditambahkan ke galeri. Periksa keterangannya satu per satu.`);
}

export async function addFromLibrary(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const ids = f.all("mediaIds").filter(Boolean);
  try {
    if (!ids.length) fail("Pilih foto dari Media dulu.");
    let sort = await nextSort();
    for (const id of ids) {
      const m = (await db.select().from(s.media).where(eq(s.media.id, id)).limit(1))[0];
      if (!m) continue;
      await saveEntity("galleryItem", "create", user.id, { mediaId: id, caption: m.alt || "Foto Kedai Madya", sort: sort++ });
    }
  } catch (e) { return toState(e); }
  goWith("/admin/galeri", `${ids.length} foto ditambahkan ke galeri.`);
}

export async function saveGalleryItem(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  try {
    const id = f.str("id");
    if (!id) fail("Foto tidak dikenal.");
    await saveEntity("galleryItem", "update", user.id, { caption: f.str("caption"), sort: f.int("sort") }, id);
  } catch (e) { return toState(e); }
  refresh();
  return okState("Tersimpan.");
}

export async function deleteGalleryItem(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  if (id) await saveEntity("galleryItem", "delete", user.id, {}, id);
  goWith("/admin/galeri", "Foto dikeluarkan dari galeri. Filenya masih ada di Media.");
}
