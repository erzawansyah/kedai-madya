/* Import books from the old Supabase catalogue (table daftar_buku_madya) into the CMS.
 * Used by scripts/import-buku.ts and by the "Impor dari katalog lama" button in /admin/buku.
 * Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_PUBLISHABLE_KEY if the table is readable). */
import { eq } from "drizzle-orm";
import { db, schema as s } from "../db/client";

type Row = {
  id: string; judul: string; penulis: string[] | null; penerjemah: string[] | null; penerbit: string | null;
  tahun_terbit: number | null; bahasa: string | null; jumlah_halaman: string | number | null; genre: string[] | null;
  kategori_buku: string[] | null; sinopsis_singkat: string | null; isbn: string | null; cover_url: string | null;
  metadata_tambahan: { key: string; label: string; value: string }[] | null;
};

export type ImportReport = { fetched: number; created: number; updated: number; covers: number; errors: string[] };

export async function importBooksFromSupabase(opts: { saveCoverFromUrl: (url: string, alt: string) => Promise<string>; updateExisting?: boolean }): Promise<ImportReport> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di .env");
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/daftar_buku_madya?select=*&order=judul.asc,id.asc`, { headers: { apikey: key, Authorization: `Bearer ${key}`, Range: `${from}-${from + 999}` } });
    if (!res.ok) throw new Error(`Supabase menolak (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const page = (await res.json()) as Row[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  const rep: ImportReport = { fetched: rows.length, created: 0, updated: 0, covers: 0, errors: [] };
  for (const r of rows) {
    try {
      const existing = (await db.select().from(s.books).where(eq(s.books.sourceId, r.id)).limit(1))[0];
      if (existing && !opts.updateExisting) continue;
      let coverId = existing?.coverId ?? null;
      if (!coverId && r.cover_url) {
        try {
          coverId = await opts.saveCoverFromUrl(r.cover_url, `Sampul buku ${r.judul}`); rep.covers++;
        } catch (e) { rep.errors.push(`sampul ${r.judul}: ${(e as Error).message}`); }
      }
      const pages = r.jumlah_halaman == null ? null : parseInt(String(r.jumlah_halaman), 10) || null;
      const data = {
        title: r.judul, authors: r.penulis ?? [], translators: r.penerjemah ?? [], publisher: r.penerbit, year: r.tahun_terbit, language: r.bahasa,
        pages, genres: r.genre ?? [], categories: r.kategori_buku ?? [], synopsis: r.sinopsis_singkat, isbn: r.isbn, coverId,
        meta: (r.metadata_tambahan ?? []).filter((m) => m && m.value), sourceId: r.id,
      };
      if (existing) { await db.update(s.books).set(data).where(eq(s.books.id, existing.id)); rep.updated++; }
      else {
        // replace a seeded placeholder with the same title, else insert
        const dup = (await db.select().from(s.books).where(eq(s.books.title, r.judul)).limit(1))[0];
        if (dup && !dup.sourceId) { await db.update(s.books).set({ ...data, coverId: data.coverId ?? dup.coverId }).where(eq(s.books.id, dup.id)); rep.updated++; }
        else { await db.insert(s.books).values({ id: crypto.randomUUID(), ...data }); rep.created++; }
      }
    } catch (e) { rep.errors.push(`${r.judul}: ${(e as Error).message}`); }
  }
  return rep;
}
