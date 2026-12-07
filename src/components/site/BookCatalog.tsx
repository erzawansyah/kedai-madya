import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { BookCard } from "./books";
import { CatalogFilters } from "./CatalogFilters";
import { CATALOG_PAGE, catalogHref, filterCatalog, type CatalogQuery } from "./catalog-query";

export type { CatalogBook } from "./catalog-query";
import type { CatalogBook } from "./catalog-query";

/** Page numbers to show: first, last, and a window around the current page, with gaps as null. */
function pageList(cur: number, last: number): (number | null)[] {
  const keep = new Set([1, last, cur - 1, cur, cur + 1].filter((n) => n >= 1 && n <= last));
  const out: (number | null)[] = [];
  let prev = 0;
  for (const n of [...keep].sort((a, b) => a - b)) {
    if (n - prev === 2) out.push(n - 1);
    else if (n - prev > 2) out.push(null);
    out.push(n);
    prev = n;
  }
  return out;
}

function Pagination({ q, page, last }: { q: CatalogQuery; page: number; last: number }) {
  if (last <= 1) return null;
  return (
    <nav className="pager" aria-label="Halaman katalog">
      {page > 1 ? (
        <Link className="pager-step" href={catalogHref(q, page - 1)} rel="prev">
          <ChevronLeft aria-hidden="true" />
          <span>Sebelumnya</span>
        </Link>
      ) : (
        <span className="pager-step" aria-disabled="true"><ChevronLeft aria-hidden="true" /><span>Sebelumnya</span></span>
      )}
      <ol>
        {pageList(page, last).map((n, i) =>
          n === null ? (
            <li key={`gap${i}`} className="gap" aria-hidden="true">…</li>
          ) : (
            <li key={n}>
              <Link href={catalogHref(q, n)} aria-current={n === page ? "page" : undefined} aria-label={`Halaman ${n}`}>
                {n}
              </Link>
            </li>
          ),
        )}
      </ol>
      {page < last ? (
        <Link className="pager-step" href={catalogHref(q, page + 1)} rel="next">
          <span>Berikutnya</span>
          <ChevronRight aria-hidden="true" />
        </Link>
      ) : (
        <span className="pager-step" aria-disabled="true"><span>Berikutnya</span><ChevronRight aria-hidden="true" /></span>
      )}
    </nav>
  );
}

/** Server-rendered catalogue page: filters (client, they only change the URL), count, grid, pager. */
export function BookCatalog({ books, query, genres }: { books: CatalogBook[]; query: CatalogQuery; genres: string[] }) {
  const found = filterCatalog(books, query);
  const last = Math.max(1, Math.ceil(found.length / CATALOG_PAGE));
  const page = Math.min(query.hal, last);
  const shown = found.slice((page - 1) * CATALOG_PAGE, page * CATALOG_PAGE);
  const filtered = !!(query.cari || query.genre || query.rak);
  const from = (page - 1) * CATALOG_PAGE + 1;

  return (
    <div className="catalog">
      <CatalogFilters query={query} genres={genres} />
      <p className="cat-count" aria-live="polite">
        {filtered ? `${found.length} dari ${books.length} judul` : `${books.length} judul`}
        {last > 1 && <span> · halaman {page} dari {last} ({from}–{from + shown.length - 1})</span>}
      </p>
      {shown.length ? (
        <ul className="cat-grid">
          {shown.map((b) => (
            <li key={b.id}><BookCard book={b} /></li>
          ))}
        </ul>
      ) : (
        <div className="cat-empty">
          <p>Belum ketemu. Coba kata lain, atau tanya langsung ke yang jaga kedai.</p>
          {filtered && <Link className="btn ghost" href="/rak-buku#katalog">Tampilkan semua buku</Link>}
        </div>
      )}
      <Pagination q={query} page={page} last={last} />
    </div>
  );
}
