"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { AiImage } from "./AiBadge";

export type CatalogBook = {
  id: string;
  title: string;
  authors: string[];
  genres: string[];
  year: number | null;
  cover: string | null;
  /** cover is an AI illustration */
  coverAi: boolean;
  color: string | null;
  onShelf: boolean;
};

const PAGE = 48;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Client-side catalogue: title/author search, genre filter, "on the shelf" toggle, paged cover grid. */
export function BookCatalog({ books }: { books: CatalogBook[] }) {
  const [q, setQ] = useState("");
  const [genre, setGenre] = useState("");
  const [shelfOnly, setShelfOnly] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const dq = useDeferredValue(q);

  const index = useMemo(() => books.map((b) => ({ b, text: norm(`${b.title} ${b.authors.join(" ")}`) })), [books]);
  const genres = useMemo(() => [...new Set(books.flatMap((b) => b.genres))].sort((a, b) => a.localeCompare(b, "id")), [books]);

  const list = useMemo(() => {
    const words = norm(dq).split(/\s+/).filter(Boolean);
    return index
      .filter(({ b, text }) => (!genre || b.genres.includes(genre)) && (!shelfOnly || b.onShelf) && words.every((w) => text.includes(w)))
      .map(({ b }) => b);
  }, [index, dq, genre, shelfOnly]);

  const shown = list.slice(0, limit);

  return (
    <div className="catalog">
      <form className="cat-tools" role="search" onSubmit={(e) => e.preventDefault()}>
        <label className="cat-search">
          <span className="sr">Cari judul atau penulis</span>
          <Search aria-hidden="true" />
          <input
            type="search"
            placeholder="Cari judul atau penulis"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
          />
        </label>
        {genres.length > 0 && (
          <label className="cat-genre">
            <span className="sr">Saring genre</span>
            <select
              value={genre}
              onChange={(e) => {
                setGenre(e.target.value);
                setLimit(PAGE);
              }}
            >
              <option value="">Semua genre</option>
              {genres.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
        )}
        <label className="cat-check">
          <input
            type="checkbox"
            checked={shelfOnly}
            onChange={(e) => {
              setShelfOnly(e.target.checked);
              setLimit(PAGE);
            }}
          />
          Hanya yang ada di rak
        </label>
      </form>
      <p className="cat-count" aria-live="polite">
        {list.length === books.length ? `${books.length} judul` : `${list.length} dari ${books.length} judul`}
      </p>
      {shown.length ? (
        <ul className="cat-grid">
          {shown.map((b) => (
            <li key={b.id}>
              <Link href={`/rak-buku/${encodeURIComponent(b.id)}`}>
                {b.cover ? (
                  <AiImage src={b.cover} alt="" ai={b.coverAi} small loading="lazy" width={170} height={255} />
                ) : (
                  <span className="book-ph" style={{ background: b.color ?? "#6d4527" }} aria-hidden="true">{b.title}</span>
                )}
                <b>{b.title}</b>
                {b.authors.length > 0 && <span>{b.authors.join(", ")}</span>}
                {!b.onShelf && <em>Sedang tidak di rak</em>}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cat-empty">Belum ketemu. Coba kata lain, atau tanya langsung ke yang jaga kedai.</p>
      )}
      {list.length > shown.length && (
        <div className="endcta">
          <button type="button" className="btn" onClick={() => setLimit((l) => l + PAGE)}>
            Tampilkan lagi ({list.length - shown.length} judul)
          </button>
        </div>
      )}
    </div>
  );
}
