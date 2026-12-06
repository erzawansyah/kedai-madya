import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getMediaMap, listBooks } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { pageMeta } from "@/components/site/meta";
import { AiImage } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

async function load(id: string) {
  const cs = await getPreviewChangeset();
  const books = await listBooks(cs);
  const book = books.find((b) => b.id === id);
  return book ? { book, books } : null;
}

export async function generateMetadata({ params }: PageProps<"/rak-buku/[id]">) {
  const { id } = await params;
  const r = await load(decode(id));
  if (!r) return { title: "Buku tidak ditemukan" };
  const { book } = r;
  const img = book.coverId ? (await getMediaMap([book.coverId])).get(book.coverId) : undefined;
  const by = book.authors.length ? ` karya ${book.authors.join(", ")}` : "";
  const desc = book.synopsis ? book.synopsis.slice(0, 220) : `${book.title}${by}, ada di rak buku Kedai Madya. Baca di tempat sambil ngopi.`;
  return pageMeta({ title: book.title, description: desc, path: `/rak-buku/${encodeURIComponent(book.id)}`, image: img?.url });
}

export default async function BookPage({ params }: PageProps<"/rak-buku/[id]">) {
  const { id } = await params;
  const r = await load(decode(id));
  if (!r) notFound();
  const { book, books } = r;
  // A few more books by the same author or genre, for browsing.
  const more = books
    .filter((b) => b.id !== book.id && (b.authors.some((a) => book.authors.includes(a)) || b.genres.some((g) => book.genres.includes(g))))
    .slice(0, 6);
  const media = await getMediaMap([book.coverId, ...more.map((b) => b.coverId)]);
  const cover = book.coverId ? media.get(book.coverId) : undefined;

  const rows: [string, string][] = [
    ["Penulis", book.authors.join(", ")],
    ["Penerjemah", book.translators.join(", ")],
    ["Penerbit", book.publisher ?? ""],
    ["Tahun terbit", book.year ? String(book.year) : ""],
    ["Bahasa", book.language ?? ""],
    ["Halaman", book.pages ? `${book.pages} halaman` : ""],
    ["Genre", book.genres.join(", ")],
    ["Kategori", book.categories.join(", ")],
    ["ISBN", book.isbn ?? ""],
    ...book.meta.map((m) => [m.label, m.value] as [string, string]),
  ];
  const filled = rows.filter(([, v]) => v.trim());

  return (
    <section className="band">
      <div className="wrap">
        <div className="crumb2"><Link href="/">Beranda</Link> / <Link href="/rak-buku">Rak buku</Link> / {book.title}</div>
      </div>
      <div className="wrap bookd">
        <div className="bookd-cover">
          {cover ? (
            <AiImage src={cover.url} alt={`Sampul buku ${book.title}`} ai={cover.aiGenerated} width={cover.width ?? undefined} height={cover.height ?? undefined} />
          ) : (
            <span className="book-ph" style={{ background: book.spineColor ?? "#6d4527" }} aria-hidden="true">{book.title}</span>
          )}
        </div>
        <div>
          <span className={book.onShelf ? "shelf-chip" : "shelf-chip off"}>{book.onShelf ? "Ada di rak" : "Sedang tidak di rak"}</span>
          <h1>{book.title}</h1>
          {book.authors.length > 0 && <p className="bookd-by">{book.authors.join(", ")}</p>}
          {book.synopsis ? (
            <div className="bookd-syn">
              <h2>Sinopsis</h2>
              {book.synopsis.split(/\n{2,}/).map((para, k) => <p key={k}>{para}</p>)}
            </div>
          ) : (
            <p className="bookd-syn muted-note">Sinopsis belum ditulis. Bukunya bisa langsung dibaca di kedai.</p>
          )}
          {filled.length > 0 && (
            <table className="spec">
              <tbody>
                {filled.map(([k, v]) => (
                  <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <p style={{ fontSize: 15, color: "var(--soft)" }}>Dibaca di tempat. Rak paling atas tinggi, tinggal minta tolong yang jaga kalau perlu tangga.</p>
          <div className="endcta" style={{ justifyContent: "flex-start" }}>
            <Link className="btn ghost" href="/rak-buku#katalog"><ArrowLeft aria-hidden="true" />Kembali ke katalog</Link>
          </div>
        </div>
      </div>
      {more.length > 0 && (
        <div className="wrap" style={{ marginTop: 56 }}>
          <div className="head"><h2>Masih serumpun</h2></div>
          <ul className="cat-grid">
            {more.map((b) => {
              const m = b.coverId ? media.get(b.coverId) : undefined;
              return (
                <li key={b.id}>
                  <Link href={`/rak-buku/${encodeURIComponent(b.id)}`}>
                    {m ? <AiImage src={m.url} alt="" ai={m.aiGenerated} small loading="lazy" width={170} height={255} /> : <span className="book-ph" style={{ background: b.spineColor ?? "#6d4527" }} aria-hidden="true">{b.title}</span>}
                    <b>{b.title}</b>
                    {b.authors.length > 0 && <span>{b.authors.join(", ")}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
