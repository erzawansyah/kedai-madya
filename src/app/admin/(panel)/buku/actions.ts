"use server";
import { sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { saveMediaFromUrl } from "@/lib/media";
import { importBooksFromSupabase } from "@/lib/import-supabase";
import { ContentError } from "@/lib/content/changesets";
import { reader, saveEntity, checkEntity, toState, goWith, fail, FormFail } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";
import { parseBookRows } from "./import-file";
import type { ImportState } from "./types";

export async function saveBook(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  let newId = id;
  try {
    const keys = f.all("meta_key"), labels = f.all("meta_label"), values = f.all("meta_value");
    const meta = values.map((value, i) => ({ key: keys[i] || (labels[i] ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "_"), label: labels[i] ?? "", value }))
      .filter((m) => m.value && m.label);
    const data = {
      title: f.str("title"), authors: f.csv("authors"), translators: f.csv("translators"), publisher: f.opt("publisher"),
      year: f.optInt("year"), language: f.opt("language"), pages: f.optInt("pages"), genres: f.csv("genres"), categories: f.csv("categories"),
      synopsis: f.opt("synopsis"), isbn: f.opt("isbn"), coverId: f.all("coverId").find(Boolean) ?? null,
      spineColor: f.opt("spineColor"), meta, onShelf: f.bool("onShelf"),
    };
    newId = await saveEntity("book", id ? "update" : "create", user.id, data, id || undefined);
  } catch (e) { return toState(e); }
  goWith(`/admin/buku/${newId}`, id ? "Buku disimpan." : "Buku ditambahkan.");
}

export async function deleteBook(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  if (id) await saveEntity("book", "delete", user.id, {}, id);
  goWith("/admin/buku", "Buku dihapus dari katalog.");
}

export async function importFromSupabase(_: ImportState, fd: FormData): Promise<ImportState> {
  await requireUser();
  if (!process.env.SUPABASE_URL || !(process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY)) {
    return { error: "SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di server. Minta pengelola teknis mengisinya, atau pakai impor file CSV/JSON di bawah.", at: Date.now() };
  }
  try {
    const rep = await importBooksFromSupabase({
      saveCoverFromUrl: async (url, alt) => (await saveMediaFromUrl(url, { alt })).id,
      updateExisting: reader(fd).bool("updateExisting"),
    });
    const more = rep.errors.length > 50 ? [`...dan ${rep.errors.length - 50} catatan lain.`] : [];
    return { ok: `Impor selesai: ${rep.created} buku baru, ${rep.updated} diperbarui, ${rep.skipped} sudah ada.`, at: Date.now(), report: { source: "supabase", ...rep, errors: [...rep.errors.slice(0, 50), ...more] } };
  } catch (e) { return toState(e); }
}

export async function importFromFile(_: ImportState, fd: FormData): Promise<ImportState> {
  const user = await requireUser();
  const f = reader(fd);
  try {
    const file = f.files("file")[0];
    if (!file) fail("Pilih file CSV atau JSON dulu.");
    if (file.size > 5 * 1024 * 1024) fail("File terlalu besar (maks 5 MB).");
    const rows = parseBookRows(await file.text(), file.name);
    if (!rows.some((r) => r.book)) fail("Tidak ada data buku yang terbaca di file itu.");
    if (rows.length > 3000) fail("Maksimal 3.000 buku sekali impor.");
    const withCovers = f.bool("covers");
    const existing = new Set((await db.select({ t: sql<string>`lower(${s.books.title})` }).from(s.books)).map((r) => r.t));
    const rep = { source: "file" as const, fetched: rows.length, created: 0, updated: 0, skipped: 0, covers: 0, errors: [] as string[] };
    const where = (line: number) => (/\.json$/i.test(file.name) ? `Data ke-${line}` : `Baris ${line}`);
    let failed = 0;
    for (const { line, book } of rows) {
      if (!book) { failed++; rep.errors.push(`${where(line)}: judul kosong, dilewati.`); continue; }
      const key = book.title.toLowerCase();
      if (existing.has(key)) { rep.skipped++; continue; }
      const { coverUrl, ...data } = book;
      try {
        // Validate against the registry schema before downloading anything.
        checkEntity("book", "create", { ...data, coverId: null });
        let coverId: string | null = null;
        if (withCovers && coverUrl) {
          try { coverId = (await saveMediaFromUrl(coverUrl, { alt: `Sampul buku ${book.title}` })).id; rep.covers++; }
          catch (e) {
            console.error("[book import] cover", coverUrl, e instanceof Error ? e.message : e);
            rep.errors.push(`${where(line)} (${book.title}): sampul tidak bisa diunduh, buku disimpan tanpa sampul.`);
          }
        }
        await saveEntity("book", "create", user.id, { ...data, coverId });
        existing.add(key);
        rep.created++;
      } catch (e) {
        failed++;
        if (e instanceof FormFail || e instanceof ContentError) rep.errors.push(`${where(line)} (${book.title}): ${e.message}`);
        else {
          console.error("[book import] row", line, e instanceof Error ? e.message : e);
          rep.errors.push(`${where(line)} (${book.title}): gagal disimpan.`);
        }
      }
    }
    const more = rep.errors.length > 50 ? [`...dan ${rep.errors.length - 50} catatan lain.`] : [];
    return {
      ok: `Impor selesai: ${rep.created} buku baru, ${rep.skipped} dilewati karena judulnya sudah ada${failed ? `, ${failed} baris gagal (lihat catatan)` : ""}.`,
      at: Date.now(),
      report: { ...rep, errors: [...rep.errors.slice(0, 50), ...more] },
    };
  } catch (e) { return toState(e); }
}
