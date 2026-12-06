import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listReviews } from "@/lib/content/read";
import { PageHeader, Flash, Empty } from "@/components/admin/ui";
import { ConfirmForm } from "@/components/admin/form";
import { deleteReview } from "./actions";

export const dynamic = "force-dynamic";

export default async function UlasanPage(props: PageProps<"/admin/ulasan">) {
  await requireUser();
  const sp = await props.searchParams;
  const reviews = await listReviews();
  return (
    <>
      <PageHeader title="Ulasan" lead="Salin ulasan asli dari Google Maps. Jangan menulis ulasan karangan." actions={<Link className="btn" href="/admin/ulasan/baru">+ Tambah ulasan</Link>} />
      <Flash sp={sp} />
      {!reviews.length ? <Empty action={<Link className="btn" href="/admin/ulasan/baru">Tambah ulasan</Link>}>Belum ada ulasan.</Empty> : (
        <table className="tbl">
          <thead><tr><th scope="col">Pengulas</th><th scope="col">Bintang</th><th scope="col">Ulasan</th><th scope="col" className="num">Urutan</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>
            {reviews.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/admin/ulasan/${r.id}`}><b>{r.author}</b></Link><div className="muted">{r.source}{r.dateLabel ? ` · ${r.dateLabel}` : ""}</div></td>
                <td><span aria-label={`${r.rating} dari 5 bintang`}>{"★".repeat(r.rating)}<span className="muted">{"★".repeat(5 - r.rating)}</span></span></td>
                <td style={{ maxWidth: 420 }}>{r.text.length > 140 ? r.text.slice(0, 140) + "…" : r.text}</td>
                <td className="num">{r.sort}</td>
                <td>
                  <div className="inline-actions">
                    <Link className="btn ghost sm" href={`/admin/ulasan/${r.id}`}>Ubah</Link>
                    <ConfirmForm action={deleteReview} hidden={{ id: r.id }} label="Hapus" className="btn ghost sm" title={`Hapus ulasan dari ${r.author}?`} message="Ulasan hilang dari situs." />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
