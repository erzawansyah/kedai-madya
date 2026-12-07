import type { CardBook } from "./books";

export type CatalogBook = CardBook & { genres: string[]; year: number | null };

/** Catalogue state lives in the URL: ?cari=&genre=&rak=1&hal=2 (shareable, works without JS, Back works). */
export type CatalogQuery = { cari: string; genre: string; rak: boolean; hal: number };

export const CATALOG_PAGE = 24;
const BASE = "/rak-buku";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function readCatalogQuery(sp: Record<string, string | string[] | undefined>): CatalogQuery {
  const one = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
  };
  const hal = parseInt(one("hal"), 10);
  return { cari: one("cari").slice(0, 100), genre: one("genre").slice(0, 100), rak: one("rak") === "1", hal: Number.isFinite(hal) && hal > 1 ? hal : 1 };
}

/** URL for a catalogue state; empty values and page 1 are left out so URLs stay short. */
export function catalogHref(q: CatalogQuery, hal = q.hal) {
  const p = new URLSearchParams();
  if (q.cari) p.set("cari", q.cari);
  if (q.genre) p.set("genre", q.genre);
  if (q.rak) p.set("rak", "1");
  if (hal > 1) p.set("hal", String(hal));
  const s = p.toString();
  return `${BASE}${s ? `?${s}` : ""}#katalog`;
}

export function filterCatalog(books: CatalogBook[], q: CatalogQuery) {
  const words = norm(q.cari).split(/\s+/).filter(Boolean);
  return books.filter(
    (b) =>
      (!q.genre || b.genres.includes(q.genre)) &&
      (!q.rak || b.onShelf) &&
      (!words.length || words.every((w) => norm(`${b.title} ${b.authors.join(" ")}`).includes(w))),
  );
}

