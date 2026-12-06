import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listPosts, getMediaMap } from "@/lib/content/read";
import { PageHeader, Flash, Thumb, Empty } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function BlogPage(props: PageProps<"/admin/blog">) {
  await requireUser();
  const sp = await props.searchParams;
  const posts = await listPosts(null, true);
  const media = await getMediaMap(posts.map((p) => p.coverId));
  return (
    <>
      <PageHeader title="Blog" lead="Cerita dan kabar dari Madya. Tulis pakai Markdown, pratinjaunya muncul di sebelah." actions={<Link className="btn" href="/admin/blog/baru">+ Tulis artikel</Link>} />
      <Flash sp={sp} />
      {!posts.length ? <Empty action={<Link className="btn" href="/admin/blog/baru">Tulis artikel pertama</Link>}>Belum ada artikel.</Empty> : (
        <table className="tbl">
          <thead><tr><th scope="col">Sampul</th><th scope="col">Judul</th><th scope="col">Tanggal</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>
            {posts.map((p) => {
              const m = media.get(p.coverId ?? "");
              return (
                <tr key={p.id}>
                  <td><Thumb url={m?.url} alt="" ai={m?.aiGenerated} /></td>
                  <td><Link href={`/admin/blog/${p.id}`}><b>{p.title}</b></Link><div className="muted mono">/blog/{p.slug}</div></td>
                  <td>{p.dateLabel}</td>
                  <td>
                    {p.published ? <span className="pill ok">Tayang</span> : <span className="pill">Draf</span>}{" "}
                    {p.featured ? <span className="pill warn">Unggulan</span> : null}
                  </td>
                  <td><Link className="btn ghost sm" href={`/admin/blog/${p.id}`}>Ubah</Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
