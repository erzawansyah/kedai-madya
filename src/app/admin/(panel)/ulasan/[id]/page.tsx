import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getLive } from "@/lib/content/changesets";
import type { Review } from "@/lib/content/read";
import { PageHeader, Flash } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { saveReview } from "../actions";

export const dynamic = "force-dynamic";

export default async function UlasanEdit(props: PageProps<"/admin/ulasan/[id]">) {
  await requireUser();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const isNew = id === "baru";
  const r = isNew ? null : ((await getLive("review", id)) as Review | null);
  if (!isNew && !r) notFound();

  return (
    <>
      <PageHeader title={r ? `Ulasan ${r.author}` : "Ulasan baru"} back={{ href: "/admin/ulasan", label: "Semua ulasan" }} lead="Salin persis dari Google Maps, termasuk ejaannya." />
      <Flash sp={sp} />
      <ActionForm action={saveReview} aria-label="Form ulasan">
        {r ? <input type="hidden" name="id" value={r.id} /> : null}
        <section className="card form">
          <div className="row">
            <div className="field"><label htmlFor="author">Nama pengulas</label><input id="author" name="author" defaultValue={r?.author} required maxLength={80} /></div>
            <div className="field">
              <label htmlFor="rating">Bintang</label>
              <select id="rating" name="rating" defaultValue={String(r?.rating ?? 5)}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} bintang</option>)}
              </select>
            </div>
          </div>
          <div className="field"><label htmlFor="text">Isi ulasan</label><textarea id="text" name="text" defaultValue={r?.text} required maxLength={1200} rows={5} /></div>
          <div className="row">
            <div className="field"><label htmlFor="dateLabel">Tanggal (teks)</label><input id="dateLabel" name="dateLabel" defaultValue={r?.dateLabel} maxLength={40} placeholder="mis. 2 bulan lalu" /></div>
            <div className="field"><label htmlFor="source">Sumber</label><input id="source" name="source" defaultValue={r?.source ?? "Ulasan Google"} maxLength={40} /></div>
            <div className="field"><label htmlFor="sort">Urutan</label><input id="sort" name="sort" type="number" defaultValue={r?.sort ?? 0} /></div>
          </div>
        </section>
        <div className="form-actions"><SubmitButton>{r ? "Simpan ulasan" : "Tambah ulasan"}</SubmitButton></div>
      </ActionForm>
    </>
  );
}
