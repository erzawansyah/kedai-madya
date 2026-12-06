import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { listChangesets } from "@/lib/content/changesets";
import { PageHeader, Flash, fmtDate } from "@/components/admin/ui";
import { OP_LABEL, SOURCE_LABEL } from "@/components/admin/labels";
import { entityName, revisionLink } from "./riwayat/format";

export const dynamic = "force-dynamic";

const n = async (t: SQLiteTable) => (await db.select({ n: count() }).from(t))[0].n;

export default async function AdminHome(props: PageProps<"/admin">) {
  const user = await requireUser();
  const sp = await props.searchParams;
  const [menu, products, books, posts, events, gallery, reviews, media] = await Promise.all([
    n(s.menuItems), n(s.products), n(s.books), n(s.posts), n(s.events), n(s.galleryItems), n(s.reviews), n(s.media),
  ]);
  const open = await listChangesets("open", 6);
  const users = await db.select({ id: s.users.id, name: s.users.name }).from(s.users);
  const who = (id: string | null) => users.find((u) => u.id === id)?.name ?? "–";
  const recent = await db.select().from(s.revisions).orderBy(desc(s.revisions.at)).limit(8);
  const [{ n: hidden }] = await db.select({ n: count() }).from(s.menuItems).where(eq(s.menuItems.available, false));

  const stats = [
    { href: "/admin/menu", label: "item menu", value: menu },
    { href: "/admin/produk", label: "produk kopi", value: products },
    { href: "/admin/buku", label: "buku di katalog", value: books },
    { href: "/admin/blog", label: "artikel", value: posts },
    { href: "/admin/agenda", label: "agenda", value: events },
    { href: "/admin/galeri", label: "foto galeri", value: gallery },
    { href: "/admin/ulasan", label: "ulasan", value: reviews },
    { href: "/admin/media", label: "file media", value: media },
  ];

  return (
    <>
      <PageHeader title={`Halo, ${user.name}`} lead="Ringkasan isi situs Kedai Madya. Mau ubah apa hari ini?" />
      <Flash sp={sp} />

      {open.length ? (
        <section className="card" aria-labelledby="h-open" style={{ borderColor: "var(--accent)" }}>
          <div className="section-head">
            <h2 id="h-open">Menunggu persetujuan ({open.length})</h2>
            <Link className="btn accent sm" href="/admin/perubahan">Lihat semua</Link>
          </div>
          <p className="muted" style={{ marginTop: 0 }}>Usulan dari asisten atau agent luar belum tayang sebelum disetujui.</p>
          <ul className="list">
            {open.map((c) => (
              <li key={c.id}>
                <span>
                  <Link href={`/admin/perubahan/${c.id}`}><b>{c.title}</b></Link>
                  <span className="meta"> · {c.client ?? SOURCE_LABEL[c.source]} · {c.changeCount} perubahan · {fmtDate(c.createdAt)}</span>
                </span>
                <Link className="btn ghost sm" href={`/admin/perubahan/${c.id}`}>Periksa</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="section" aria-labelledby="h-stats">
        <h2 id="h-stats">Isi situs</h2>
        <div className="stats">
          {stats.map((x) => (
            <Link key={x.href} href={x.href} className="stat"><b>{x.value}</b><span>{x.label}</span></Link>
          ))}
        </div>
        {hidden ? <p className="muted">{hidden} item menu sedang ditandai habis.</p> : null}
      </section>

      <section className="section" aria-labelledby="h-quick">
        <h2 id="h-quick">Jalan pintas</h2>
        <div className="quick">
          <Link className="btn" href="/admin/menu">Ubah harga menu</Link>
          <Link className="btn ghost" href="/admin/blog/baru">Tulis artikel</Link>
          <Link className="btn ghost" href="/admin/agenda/baru">Tambah agenda</Link>
          <Link className="btn ghost" href="/admin/galeri">Unggah foto galeri</Link>
          <Link className="btn ghost" href="/admin/buku/baru">Tambah buku</Link>
          <Link className="btn ghost" href="/admin/agent">Hubungkan ke agent</Link>
        </div>
      </section>

      <section className="section" aria-labelledby="h-rev">
        <div className="section-head">
          <h2 id="h-rev">Perubahan terakhir</h2>
          <Link className="btn ghost sm" href="/admin/riwayat">Riwayat lengkap</Link>
        </div>
        {recent.length ? (
          <div className="card">
            <ul className="list">
              {recent.map((r) => {
                const link = revisionLink(r);
                return (
                  <li key={r.id}>
                    <span>
                      <b>{(OP_LABEL as Record<string, string>)[r.op] ?? r.op}</b> {entityName(r.entity)}
                      {link ? <> · <Link href={link.href}>{link.label}</Link></> : null}
                      <span className="meta"> · {who(r.userId)} · {fmtDate(r.at)}{r.changesetId ? " · lewat persetujuan" : ""}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : <p className="muted">Belum ada perubahan yang tercatat.</p>}
      </section>
    </>
  );
}
