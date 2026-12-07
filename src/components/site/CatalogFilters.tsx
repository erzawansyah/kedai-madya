"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { catalogHref, type CatalogQuery } from "./catalog-query";

/**
 * Search, genre and "on the shelf" filters. They only change the URL (?cari=&genre=&rak=), and the
 * server renders the matching page, so a filtered view can be shared and Back returns to it.
 * Without JS the form still works as a plain GET form. Any filter change goes back to page 1.
 */
export function CatalogFilters({ query, genres }: { query: CatalogQuery; genres: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [cari, setCari] = useState(query.cari);
  // Keep the input in step when the URL changes from outside (Back, "Tampilkan semua buku").
  const [seen, setSeen] = useState(query.cari);
  if (seen !== query.cari) {
    setSeen(query.cari);
    setCari(query.cari);
  }

  const go = (next: Partial<CatalogQuery>) =>
    start(() => router.push(catalogHref({ ...query, cari: cari.trim(), ...next, hal: 1 }), { scroll: false }));

  return (
    <form
      className="cat-tools"
      role="search"
      action="/rak-buku#katalog"
      method="get"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        go({});
      }}
    >
      <label className="cat-search">
        <span className="sr">Cari judul atau penulis</span>
        <Search aria-hidden="true" />
        <input type="search" name="cari" placeholder="Cari judul atau penulis" value={cari} onChange={(e) => setCari(e.target.value)} enterKeyHint="search" />
        {cari && (
          <button
            type="button"
            className="cat-clear"
            aria-label="Hapus pencarian"
            onClick={() => {
              setCari("");
              go({ cari: "" });
            }}
          >
            <X aria-hidden="true" />
          </button>
        )}
      </label>
      {genres.length > 0 && (
        <label className="cat-genre">
          <span className="sr">Saring genre</span>
          <select name="genre" value={query.genre} onChange={(e) => go({ genre: e.target.value })}>
            <option value="">Semua genre</option>
            {genres.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </label>
      )}
      <label className="cat-check">
        <input type="checkbox" name="rak" value="1" checked={query.rak} onChange={(e) => go({ rak: e.target.checked })} />
        Hanya yang ada di rak
      </label>
      <button type="submit" className="btn cat-go">Cari</button>
    </form>
  );
}
