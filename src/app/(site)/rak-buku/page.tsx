import Link from "next/link";
import { getMediaMap, listBooks, listPosts } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { BookShelf, type ShelfBook } from "@/components/site/BookShelf";
import { BookCatalog } from "@/components/site/BookCatalog";
import { readCatalogQuery, type CatalogBook } from "@/components/site/catalog-query";
import { CountUp } from "@/components/site/CountUp";
import { PostCard } from "@/components/site/PostCard";
import { pageMeta } from "@/components/site/meta";
import { AiBadge } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: "Rak buku",
  description: "Katalog rak buku Kedai Madya: cari judul atau penulis, saring per genre. Pesan kopi, ambil buku, baca sepuasnya di tempat.",
  path: "/rak-buku",
  image: "/media/seed/garasi.webp",
});

const SHELF_MAX = 40;

export default async function RakBukuPage({ searchParams }: PageProps<"/rak-buku">) {
  const query = readCatalogQuery(await searchParams);
  const cs = await getPreviewChangeset();
  const [books, posts] = await Promise.all([listBooks(cs), listPosts(cs)]);
  const related = posts.filter((p) => p.slug === "rak-buku" || p.slug === "menyampul-buku-gratis");
  const media = await getMediaMap([...books.map((b) => b.coverId), ...related.map((p) => p.coverId), "seed-garasi"]);
  const garasi = media.get("seed-garasi");
  const cover = (id: string | null) => (id ? media.get(id)?.url ?? null : null);
  const coverAi = (id: string | null) => (id ? !!media.get(id)?.aiGenerated : false);

  const onShelf = books.filter((b) => b.onShelf);
  // The swiper shows books with a cover first, so the shelf looks like a shelf.
  const shelf: ShelfBook[] = [...onShelf]
    .sort((a, b) => Number(!!cover(b.coverId)) - Number(!!cover(a.coverId)))
    .slice(0, SHELF_MAX)
    .map((b) => ({ id: b.id, title: b.title, authors: b.authors, cover: cover(b.coverId), coverAi: coverAi(b.coverId), color: b.spineColor ?? null, onShelf: b.onShelf }));
  const genres = [...new Set(books.flatMap((b) => b.genres))].sort((a, b) => a.localeCompare(b, "id"));
  const catalog: CatalogBook[] = books.map((b) => ({
    id: b.id, title: b.title, authors: b.authors, genres: b.genres, year: b.year ?? null, cover: cover(b.coverId), coverAi: coverAi(b.coverId), color: b.spineColor ?? null, onShelf: b.onShelf,
  }));

  return (
    <>
      <section className="phead photo" style={garasi ? { backgroundImage: `url('${garasi.url}')` } : undefined}>
        <AiBadge ai={garasi?.aiGenerated} />
        <div className="wrap">
          <div className="crumb"><Link href="/">Beranda</Link> / Rak buku</div>
          <h1>Rak buku Madya</h1>
          <p>{onShelf.length} judul di rak atas pintu masuk. Pesan kopi, ambil buku, baca sepuasnya di tempat.</p>
        </div>
      </section>
      <section id="rak" className="band">
        <div className="wrap">
          <div className="head">
            <div>
              <CountUp value={onShelf.length} className="count" />
              <h2>judul buku di rak, dibaca di tempat</h2>
            </div>
            <p>Pesan kopi, ambil buku, baca sepuasnya. Ini sebagian yang nangkring di rak Madya. Ketuk sampulnya untuk lihat sinopsis.</p>
          </div>
          {shelf.length > 0 && (
            <BookShelf books={shelf} extra={<a className="btn" href="#katalog" style={{ marginLeft: "auto" }}>Cari judul di katalog</a>} />
          )}
          <div className="rak-foot">
            <div className="box">
              <h3>Menyampul buku gratis</h3>
              <p>Salah satu warga Madya rutin menyampul buku secara sukarela: koleksi kedai maupun buku yang sengaja dibawa pengunjung.</p>
            </div>
            <div className="box">
              <h3>Ambil pakai tangga</h3>
              <p>Rak paling atas memang tinggi. Tangganya ada, tinggal bilang ke yang jaga kalau perlu bantuan.</p>
            </div>
          </div>
        </div>
      </section>
      <section id="katalog" className="band">
        <div className="wrap">
          <div className="head">
            <h2>Katalog buku</h2>
            <p>Cari berdasarkan judul atau penulis, atau saring per genre. Semua buku dibaca di tempat.</p>
          </div>
          {catalog.length ? <BookCatalog books={catalog} query={query} genres={genres} /> : <p>Katalog sedang disusun.</p>}
        </div>
      </section>
      {related.length > 0 && (
        <section className="band" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="posts">{related.map((p) => <PostCard key={p.id} post={p} media={media} />)}</div>
          </div>
        </section>
      )}
    </>
  );
}
