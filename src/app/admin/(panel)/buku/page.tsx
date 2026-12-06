import Link from "next/link";
import { and, asc, count, eq, isNull, like, or, type SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { getMediaMap } from "@/lib/content/read";
import { PageHeader, Flash, Pager, Thumb, spOne } from "@/components/admin/ui";
import { BookImport } from "./BookImport";
import { importFromFile, importFromSupabase } from "./actions";

export const dynamic = "force-dynamic";
const PAGE = 30;

export default async function BukuPage(props: PageProps<"/admin/buku">) {
  await requireUser();
  const sp = await props.searchParams;
  const q = (spOne(sp.q) ?? "").trim().slice(0, 100);
  const rak = spOne(sp.rak) ?? "";
  const conds: SQL[] = [];
  if (q) {
    const p = `%${q}%`;
    conds.push(or(like(s.books.title, p), like(s.books.authors, p), like(s.books.isbn, p), like(s.books.publisher, p), like(s.books.genres, p), like(s.books.categories, p))!);
  }
  if (rak === "ada") conds.push(eq(s.books.onShelf, true));
  if (rak === "tidak") conds.push(eq(s.books.onShelf, false));
  if (rak === "tanpa-sampul") conds.push(or(isNull(s.books.coverId), eq(s.books.coverId, ""))!);
  const where = conds.length ? and(...conds) : undefined;
  const [{ n }] = await db.select({ n: count() }).from(s.books).where(where);
  const [{ total }] = await db.select({ total: count() }).from(s.books);
  const pages = Math.max(1, Math.ceil(n / PAGE));
  const page = Math.min(pages, Math.max(1, parseInt(spOne(sp.hal) ?? "1", 10) || 1));
  const rows = await db.select().from(s.books).where(where).orderBy(asc(s.books.title)).limit(PAGE).offset((page - 1) * PAGE);
  const media = await getMediaMap(rows.map((b) => b.coverId));
  const href = (p: number) => `/admin/buku?${new URLSearchParams({ ...(q ? { q } : {}), ...(rak ? { rak } : {}), hal: String(p) })}`;
  const configured = !!process.env.SUPABASE_URL && !!(process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_PUBLISHABLE_KEY);

  return (
    <>
      <PageHeader title="Rak buku" lead={`Katalog buku yang bisa dibaca di Madya. Saat ini ada ${total} buku.`} actions={<Link className="btn" href="/admin/buku/baru">+ Tambah buku</Link>} />
      <Flash sp={sp} />

      <form className="toolbar" method="get" role="search">
        <label className="sr-only" htmlFor="q">Cari buku</label>
        <input id="q" type="search" name="q" defaultValue={q} placeholder="Cari judul, penulis, ISBN, penerbit, genre…" />
        <label className="sr-only" htmlFor="rak">Saring</label>
        <select id="rak" name="rak" defaultValue={rak}>
          <option value="">Semua buku</option>
          <option value="ada">Ada di rak</option>
          <option value="tidak">Tidak di rak</option>
          <option value="tanpa-sampul">Belum ada sampul</option>
        </select>
        <button className="btn ghost sm" type="submit">Cari</button>
        {q || rak ? <Link className="btn ghost sm" href="/admin/buku">Reset</Link> : null}
        <span className="muted">{n} hasil</span>
      </form>

      {!rows.length ? <div className="card empty">{q ? `Tidak ada buku yang cocok dengan "${q}".` : "Belum ada buku. Tambah manual atau impor di bawah."}</div> : (
        <table className="tbl">
          <thead><tr><th scope="col">Sampul</th><th scope="col">Judul</th><th scope="col">Penulis</th><th scope="col" className="num">Tahun</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>
            {rows.map((b) => {
              const m = media.get(b.coverId ?? "");
              return (
                <tr key={b.id}>
                  <td><Thumb url={m?.url} alt="" ai={m?.aiGenerated} size={40} /></td>
                  <td>
                    <Link href={`/admin/buku/${b.id}`}><b>{b.title}</b></Link>
                    {b.spineColor ? <span aria-hidden style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: b.spineColor, marginLeft: 8, verticalAlign: "middle" }} /> : null}
                    {b.publisher ? <div className="muted">{b.publisher}</div> : null}
                  </td>
                  <td>{b.authors.join(", ") || <span className="muted">–</span>}</td>
                  <td className="num">{b.year ?? "–"}</td>
                  <td>{b.onShelf ? <span className="pill ok">Di rak</span> : <span className="pill">Tidak di rak</span>}</td>
                  <td><Link className="btn ghost sm" href={`/admin/buku/${b.id}`}>Ubah</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <Pager page={page} pages={pages} href={href} />

      <section className="section" aria-labelledby="h-imp">
        <h2 id="h-imp">Impor buku</h2>
        <BookImport supabase={importFromSupabase} file={importFromFile} configured={configured} />
      </section>
    </>
  );
}

