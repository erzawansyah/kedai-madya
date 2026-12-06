import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getLive } from "@/lib/content/changesets";
import type { Book } from "@/lib/content/read";
import { PageHeader, Flash } from "@/components/admin/ui";
import { ActionForm, ColorField, ConfirmForm, MediaPicker, MetaRows, SubmitButton } from "@/components/admin/form";
import { mediaItems } from "@/components/admin/media";
import { deleteBook, saveBook } from "../actions";

export const dynamic = "force-dynamic";

export default async function BukuEdit(props: PageProps<"/admin/buku/[id]">) {
  await requireUser();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const isNew = id === "baru";
  const b = isNew ? null : ((await getLive("book", id)) as (Book & { sourceId?: string | null }) | null);
  if (!isNew && !b) notFound();
  const cover = await mediaItems([b?.coverId]);

  return (
    <>
      <PageHeader title={b ? b.title : "Buku baru"} back={{ href: "/admin/buku", label: "Semua buku" }}
        lead={b?.sourceId ? "Buku ini berasal dari katalog lama." : undefined}
        actions={b ? <a className="btn ghost sm" href={`/rak-buku/${b.id}`} target="_blank" rel="noopener">Lihat di situs ↗</a> : null} />
      <Flash sp={sp} />
      <ActionForm action={saveBook} aria-label="Form buku">
        {b ? <input type="hidden" name="id" value={b.id} /> : null}
        <section className="card form">
          <div className="field"><label htmlFor="title">Judul</label><input id="title" name="title" defaultValue={b?.title} required maxLength={200} /></div>
          <div className="row">
            <div className="field"><label htmlFor="authors">Penulis</label><input id="authors" name="authors" defaultValue={b?.authors.join(", ")} /><span className="hint">Pisahkan dengan koma.</span></div>
            <div className="field"><label htmlFor="translators">Penerjemah</label><input id="translators" name="translators" defaultValue={b?.translators.join(", ")} /><span className="hint">Pisahkan dengan koma.</span></div>
          </div>
          <div className="row">
            <div className="field"><label htmlFor="publisher">Penerbit</label><input id="publisher" name="publisher" defaultValue={b?.publisher ?? ""} maxLength={120} /></div>
            <div className="field"><label htmlFor="year">Tahun terbit</label><input id="year" name="year" inputMode="numeric" defaultValue={b?.year ?? ""} maxLength={4} /></div>
            <div className="field"><label htmlFor="pages">Jumlah halaman</label><input id="pages" name="pages" inputMode="numeric" defaultValue={b?.pages ?? ""} /></div>
            <div className="field"><label htmlFor="language">Bahasa</label><input id="language" name="language" defaultValue={b?.language ?? ""} maxLength={40} placeholder="mis. Indonesia" /></div>
          </div>
          <div className="row">
            <div className="field"><label htmlFor="genres">Genre</label><input id="genres" name="genres" defaultValue={b?.genres.join(", ")} /><span className="hint">Pisahkan dengan koma, mis. Novel, Sejarah.</span></div>
            <div className="field"><label htmlFor="categories">Kategori</label><input id="categories" name="categories" defaultValue={b?.categories.join(", ")} /><span className="hint">Pisahkan dengan koma.</span></div>
            <div className="field"><label htmlFor="isbn">ISBN</label><input id="isbn" name="isbn" defaultValue={b?.isbn ?? ""} maxLength={20} className="mono" /></div>
          </div>
          <div className="field"><label htmlFor="synopsis">Sinopsis</label><textarea id="synopsis" name="synopsis" defaultValue={b?.synopsis ?? ""} maxLength={3000} rows={6} /></div>
          <label className="check"><input type="checkbox" name="onShelf" value="1" defaultChecked={b?.onShelf ?? true} /> Ada di rak Madya sekarang</label>
        </section>
        <section className="card form">
          <div className="grid2">
            <MediaPicker name="coverId" label="Sampul" initial={cover} folder="buku" hint="Foto atau scan sampul depan." />
            <ColorField name="spineColor" label="Warna punggung buku" defaultValue={b?.spineColor} hint="Dipakai di rak 3D dan tampilan punggung buku. Kosongkan kalau tidak tahu." />
          </div>
          <MetaRows initial={b?.meta ?? []} />
        </section>
        <div className="form-actions"><SubmitButton>{b ? "Simpan buku" : "Tambah buku"}</SubmitButton></div>
      </ActionForm>
      {b ? (
        <section className="section">
          <ConfirmForm action={deleteBook} hidden={{ id: b.id }} label="Hapus buku ini" title={`Hapus "${b.title}"?`} message="Buku hilang dari katalog Rak Buku. Sampulnya tetap ada di Media." />
        </section>
      ) : null}
    </>
  );
}
