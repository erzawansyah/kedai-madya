/* Import books from the old Supabase catalogue (table daftar_buku_madya) into the CMS.
 * Used by the "Impor dari katalog lama" button in /admin/buku.
 * Needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_PUBLISHABLE_KEY if the table is readable).
 *
 * Real table shape (checked against the live table, Dec 2026): covers are Google Drive files
 * (`gdrive_id`, no cover URL), ISBN is split into `isbn_10` / `isbn_13`, `jumlah_halaman` is a string,
 * and `metadata_tambahan` is an object of optional fields (format, kota_terbit, subkategori, ...),
 * not a list. `rowToBook` maps one row and is pure, so it can be checked without a database. */
import { eq, isNull } from "drizzle-orm";
import { db, schema as s } from "../db/client";
import { CONTENT } from "./content/registry";

export type SupabaseBookRow = {
  id: string;
  judul: string;
  penulis?: string[] | null;
  penerjemah?: string[] | null;
  penerbit?: string | null;
  tahun_terbit?: number | string | null;
  bahasa?: string | null;
  jumlah_halaman?: string | number | null;
  genre?: string[] | null;
  kategori_buku?: string[] | null;
  sinopsis_singkat?: string | null;
  isbn?: string | null;
  isbn_10?: string | null;
  isbn_13?: string | null;
  cover_url?: string | null;
  gdrive_id?: string | null;
  metadata_tambahan?: Record<string, unknown> | { key: string; label: string; value: string }[] | null;
};

export type ImportReport = { fetched: number; created: number; updated: number; skipped: number; covers: number; errors: string[] };

type BookInput = ReturnType<typeof CONTENT.book.input.parse>;

/** Labels for the known keys of metadata_tambahan, in display order. Unknown keys follow, humanised. */
const META_LABELS: Record<string, string> = {
  judul_asli: "Judul asli",
  seri: "Seri",
  volume: "Volume",
  edisi: "Edisi",
  editor: "Editor",
  ilustrator: "Ilustrator",
  kota_terbit: "Kota terbit",
  format: "Format",
  subkategori: "Subkategori",
  catatan_penting: "Catatan penting",
  daftar_isi: "Daftar isi",
};

const clip = (v: string, max: number) => (v.length > max ? v.slice(0, max - 1).trimEnd() + "…" : v);
const text = (v: unknown, max: number): string | null => {
  if (v == null) return null;
  const t = String(v).trim();
  return t ? clip(t, max) : null;
};
const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v : typeof v === "string" ? [v] : [])
    .map((x) => (x == null ? "" : String(x).trim()))
    .filter(Boolean)
    .map((x) => clip(x, 200))
    .slice(0, 50);
const humanise = (k: string) => (k.charAt(0).toUpperCase() + k.slice(1)).replace(/_/g, " ");

function metaFrom(raw: SupabaseBookRow["metadata_tambahan"]): BookInput["meta"] {
  if (!raw) return [];
  const out: BookInput["meta"] = [];
  const push = (key: string, label: string, value: unknown) => {
    const v = Array.isArray(value) ? list(value).join(", ") : value == null ? "" : typeof value === "object" ? "" : String(value).trim();
    if (v) out.push({ key: clip(key, 40), label: clip(label, 60), value: clip(v, 400) });
  };
  if (Array.isArray(raw)) {
    for (const m of raw) if (m && typeof m === "object") push(String(m.key ?? ""), String(m.label ?? m.key ?? ""), m.value);
  } else {
    const keys = [...Object.keys(META_LABELS).filter((k) => k in raw), ...Object.keys(raw).filter((k) => !(k in META_LABELS)).sort()];
    for (const k of keys) push(k, META_LABELS[k] ?? humanise(k), raw[k]);
  }
  return out.slice(0, 30);
}

/** Where to download the cover from, if the row has one. */
export function coverUrlOf(r: SupabaseBookRow): string | null {
  if (r.cover_url?.trim()) return r.cover_url.trim();
  const id = r.gdrive_id?.trim();
  // Drive's thumbnail endpoint serves the image for files shared "anyone with the link".
  return id && /^[\w-]{10,200}$/.test(id) ? `https://drive.google.com/thumbnail?id=${id}&sz=w800` : null;
}

/** Map one Supabase row to a valid book record (without coverId). Throws if the row cannot be a book. */
export function rowToBook(r: SupabaseBookRow): Omit<BookInput, "coverId"> & { sourceId: string } {
  const title = text(r.judul, 200);
  if (!title) throw new Error("judul kosong");
  const year = r.tahun_terbit == null ? null : parseInt(String(r.tahun_terbit), 10);
  const pages = r.jumlah_halaman == null ? null : parseInt(String(r.jumlah_halaman), 10);
  const isbn = text(r.isbn ?? r.isbn_13 ?? r.isbn_10, 20);
  const book = CONTENT.book.input.parse({
    title,
    authors: list(r.penulis),
    translators: list(r.penerjemah),
    publisher: text(r.penerbit, 120),
    year: year && year >= 1000 && year <= 2100 ? year : null,
    language: text(r.bahasa, 40),
    pages: pages && pages >= 1 && pages <= 20000 ? pages : null,
    genres: list(r.genre),
    categories: list(r.kategori_buku),
    synopsis: text(r.sinopsis_singkat, 3000),
    isbn,
    meta: metaFrom(r.metadata_tambahan),
  });
  return { ...book, sourceId: String(r.id) };
}

/** Run `fn` over `items` with at most `n` in flight. */
async function pool<T>(items: T[], n: number, fn: (item: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

const norm = (v: string) => v.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[\u2018\u2019`]/g, "'").replace(/\s+/g, " ").trim();

/** True when `full` is `short`, or `short` followed by a subtitle ("Arketipe: ..." or "Arketipe (...)"). */
export function sameTitle(short: string, full: string) {
  const a = norm(short), b = norm(full);
  return a === b || (b.startsWith(a) && /^\s*[:(\u2013\u2014-]/.test(b.slice(a.length)));
}

/** A seeded book (no sourceId) that stands for this one: same title, or the same title without the
 *  subtitle, and the same first author when both list one. */
async function findPlaceholder(title: string, authors: string[]) {
  const seeds = await db.select().from(s.books).where(isNull(s.books.sourceId));
  const first = authors[0] ? norm(authors[0]) : null;
  return seeds.find((b) => {
    if (!sameTitle(b.title, title) && !sameTitle(title, b.title)) return false;
    const theirs = b.authors[0] ? norm(b.authors[0]) : null;
    return !first || !theirs || first === theirs;
  });
}

export async function fetchSupabaseBooks(): Promise<SupabaseBookRow[]> {
  const url = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di .env");
  const rows: SupabaseBookRow[] = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/daftar_buku_madya?select=*&order=judul.asc,id.asc`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Range: `${from}-${from + 999}` },
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Supabase menolak (${res.status}): ${(await res.text()).slice(0, 200)}`);
    const page = (await res.json()) as SupabaseBookRow[];
    rows.push(...page);
    if (page.length < 1000) break;
  }
  return rows;
}

export async function importBooksFromSupabase(opts: { saveCoverFromUrl: (url: string, alt: string) => Promise<string>; updateExisting?: boolean }): Promise<ImportReport> {
  const rows = await fetchSupabaseBooks();
  const rep: ImportReport = { fetched: rows.length, created: 0, updated: 0, skipped: 0, covers: 0, errors: [] };
  // Covers are downloaded in parallel so 160+ books finish well inside a proxy's request timeout
  // (Cloudflare cuts responses at 100 s). Already imported books are skipped, so a second click resumes.
  await pool(rows, 6, async (r) => {
    const label = r.judul || r.id;
    try {
      const data = rowToBook(r);
      const existing = (await db.select().from(s.books).where(eq(s.books.sourceId, data.sourceId)).limit(1))[0];
      if (existing && !opts.updateExisting) { rep.skipped++; return; }
      // A seeded placeholder (no sourceId) for the same book is replaced instead of duplicated.
      const dup = existing ? undefined : await findPlaceholder(data.title, data.authors);
      const target = existing ?? dup;
      let coverId = target?.coverId ?? null;
      const coverUrl = coverUrlOf(r);
      // Download only when the book has no cover yet, or when replacing a seeded placeholder (its cover is a stand-in).
      if (coverUrl && (!coverId || (target && target === dup))) {
        try {
          coverId = await opts.saveCoverFromUrl(coverUrl, `Sampul buku ${data.title}`);
          rep.covers++;
        } catch (e) {
          rep.errors.push(`${label}: sampul tidak bisa diunduh (${(e as Error).message}), buku tetap disimpan.`);
        }
      }
      if (target) {
        await db.update(s.books).set({ ...data, coverId }).where(eq(s.books.id, target.id));
        rep.updated++;
      } else {
        await db.insert(s.books).values({ id: crypto.randomUUID(), ...data, coverId });
        rep.created++;
      }
    } catch (e) {
      rep.errors.push(`${label}: ${(e as Error).message}`);
    }
  });
  return rep;
}
