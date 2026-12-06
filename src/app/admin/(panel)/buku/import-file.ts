import "server-only";

/* Parse a CSV or JSON export of the book catalogue into CMS book fields.
 * Accepts the old Supabase column names (judul, penulis, tahun_terbit, ...) or the CMS names
 * (title, authors, year, ...). Arrays may be JSON ("[...]"), Postgres ("{a,b}") or comma/semicolon lists. */

export type ParsedBook = {
  title: string; authors: string[]; translators: string[]; publisher: string | null; year: number | null; language: string | null;
  pages: number | null; genres: string[]; categories: string[]; synopsis: string | null; isbn: string | null;
  spineColor: string | null; meta: { key: string; label: string; value: string }[]; onShelf: boolean; coverUrl: string | null;
};

const ALIASES: Record<keyof ParsedBook, string[]> = {
  title: ["title", "judul"],
  authors: ["authors", "penulis", "author"],
  translators: ["translators", "penerjemah"],
  publisher: ["publisher", "penerbit"],
  year: ["year", "tahun_terbit", "tahun"],
  language: ["language", "bahasa"],
  pages: ["pages", "jumlah_halaman", "halaman"],
  genres: ["genres", "genre"],
  categories: ["categories", "kategori_buku", "kategori"],
  synopsis: ["synopsis", "sinopsis_singkat", "sinopsis"],
  isbn: ["isbn"],
  spineColor: ["spinecolor", "spine_color", "warna_punggung"],
  meta: ["meta", "metadata_tambahan"],
  onShelf: ["onshelf", "on_shelf", "di_rak"],
  coverUrl: ["cover_url", "coverurl", "sampul_url"],
};

/** Minimal RFC 4180 CSV parser (quotes, escaped quotes, CRLF, newlines in quoted cells). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  const src = text.replace(/^﻿/, "");
  const delim = (src.split(/\r?\n/, 1)[0].match(/;/g)?.length ?? 0) > (src.split(/\r?\n/, 1)[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

function toList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (v == null) return [];
  const s = String(v).trim();
  if (!s) return [];
  if (s.startsWith("[")) { try { return toList(JSON.parse(s)); } catch {} }
  if (s.startsWith("{") && s.endsWith("}")) return s.slice(1, -1).split(",").map((x) => x.replace(/^"|"$/g, "").trim()).filter(Boolean);
  return s.split(/[;,]/).map((x) => x.trim()).filter(Boolean);
}
const toStr = (v: unknown) => (v == null ? null : String(v).trim() || null);
const toInt = (v: unknown) => { const n = parseInt(String(v ?? "").replace(/[^\d]/g, ""), 10); return Number.isFinite(n) ? n : null; };
function toMeta(v: unknown): ParsedBook["meta"] {
  let arr: unknown = v;
  if (typeof v === "string") { try { arr = JSON.parse(v); } catch { return []; } }
  if (!Array.isArray(arr)) return [];
  return arr.filter((m): m is Record<string, unknown> => !!m && typeof m === "object")
    .map((m) => ({ key: String(m.key ?? "").slice(0, 40), label: String(m.label ?? m.key ?? "").slice(0, 60), value: String(m.value ?? "").slice(0, 400) }))
    .filter((m) => m.value && m.label);
}

function pick(rec: Record<string, unknown>, field: keyof ParsedBook) {
  for (const a of ALIASES[field]) if (a in rec) return rec[a];
  return undefined;
}

function normalise(rec: Record<string, unknown>): ParsedBook | null {
  const lower = Object.fromEntries(Object.entries(rec).map(([k, v]) => [k.trim().toLowerCase(), v]));
  const title = toStr(pick(lower, "title"));
  if (!title) return null;
  const year = toInt(pick(lower, "year"));
  const spine = toStr(pick(lower, "spineColor"));
  const shelf = pick(lower, "onShelf");
  return {
    title: title.slice(0, 200),
    authors: toList(pick(lower, "authors")), translators: toList(pick(lower, "translators")),
    publisher: toStr(pick(lower, "publisher")), year: year && year >= 1000 && year <= 2100 ? year : null, language: toStr(pick(lower, "language")),
    pages: toInt(pick(lower, "pages")) || null, genres: toList(pick(lower, "genres")), categories: toList(pick(lower, "categories")),
    synopsis: toStr(pick(lower, "synopsis")), isbn: toStr(pick(lower, "isbn"))?.slice(0, 20) ?? null,
    spineColor: spine && /^#[0-9a-fA-F]{6}$/.test(spine) ? spine : null, meta: toMeta(pick(lower, "meta")),
    onShelf: shelf == null || shelf === "" ? true : !/^(false|0|tidak|no)$/i.test(String(shelf)), coverUrl: toStr(pick(lower, "coverUrl")),
  };
}

/** One data row of the upload: `line` is the CSV line number (header = 1) or the 1-based JSON item index.
 * `book` is null when the row has no title. */
export type ParsedRow = { line: number; book: ParsedBook | null };

/** Parse uploaded text. Throws Error with an Indonesian message when the format is unknown. */
export function parseBooks(text: string, filename: string): ParsedBook[] {
  return parseBookRows(text, filename).map((r) => r.book).filter((b): b is ParsedBook => !!b);
}

/** Like parseBooks, but keeps every row (with its line number) so callers can report per row. */
export function parseBookRows(text: string, filename: string): ParsedRow[] {
  const t = text.trim();
  if (/\.json$/i.test(filename) || t.startsWith("[") || t.startsWith("{")) {
    let data: unknown;
    try { data = JSON.parse(t); } catch { throw new Error("File JSON tidak bisa dibaca. Pastikan isinya array data buku."); }
    if (data && !Array.isArray(data) && typeof data === "object" && Array.isArray((data as { books?: unknown }).books)) data = (data as { books: unknown[] }).books;
    if (!Array.isArray(data)) throw new Error("File JSON harus berisi array data buku.");
    return data.map((x, i) => ({ line: i + 1, book: x && typeof x === "object" && !Array.isArray(x) ? normalise(x as Record<string, unknown>) : null }));
  } else {
    const rows = parseCsv(t);
    if (rows.length < 2) throw new Error("File CSV kosong atau hanya berisi judul kolom.");
    const head = rows[0].map((h) => h.trim().toLowerCase());
    if (!head.some((h) => ALIASES.title.includes(h))) throw new Error("Kolom judul tidak ditemukan. Pakai kolom 'judul' atau 'title'.");
    return rows.slice(1).map((r, i) => ({ line: i + 2, book: normalise(Object.fromEntries(head.map((h, j) => [h, r[j] ?? ""]))) }));
  }
}
