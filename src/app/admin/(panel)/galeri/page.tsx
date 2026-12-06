import { requireUser } from "@/lib/auth";
import { listGallery, getMediaMap } from "@/lib/content/read";
import { PageHeader, Flash, Thumb } from "@/components/admin/ui";
import { ActionForm, ConfirmForm, MediaPicker, SubmitButton } from "@/components/admin/form";
import { addFromLibrary, deleteGalleryItem, saveGalleryItem, uploadGallery } from "./actions";

export const dynamic = "force-dynamic";

export default async function GaleriPage(props: PageProps<"/admin/galeri">) {
  await requireUser();
  const sp = await props.searchParams;
  const items = await listGallery();
  const media = await getMediaMap(items.map((g) => g.mediaId));

  return (
    <>
      <PageHeader title="Galeri" lead="Foto suasana Madya di halaman Galeri. Keterangan foto juga dipakai sebagai teks alt untuk pembaca layar." />
      <Flash sp={sp} />

      <div className="grid2">
        <section className="card" aria-labelledby="h-up">
          <h2 id="h-up">Unggah foto baru</h2>
          <ActionForm action={uploadGallery} aria-label="Unggah foto galeri">
            <div className="field">
              <label htmlFor="files">Foto</label>
              <input id="files" name="files" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple required />
              <span className="hint">Bisa pilih beberapa sekaligus. Maks 10 MB per foto, total sekali unggah 12 MB.</span>
            </div>
            <div className="field">
              <label htmlFor="caption">Keterangan foto</label>
              <input id="caption" name="caption" required maxLength={200} placeholder="mis. Rak buku di atas pintu, sore hari" />
              <span className="hint">Kalau mengunggah beberapa foto, keterangan ini dipakai untuk semuanya. Ubah satu per satu di daftar bawah.</span>
            </div>
            <div className="field"><label htmlFor="credit">Kredit foto</label><input id="credit" name="credit" maxLength={200} placeholder="opsional, mis. Foto: Fajar" /></div>
            <div><SubmitButton pendingText="Mengunggah…">Unggah ke galeri</SubmitButton></div>
          </ActionForm>
        </section>
        <section className="card" aria-labelledby="h-lib">
          <h2 id="h-lib">Ambil dari Media</h2>
          <ActionForm action={addFromLibrary} aria-label="Tambah foto dari media">
            <MediaPicker name="mediaIds" label="Foto yang sudah ada" initial={[]} multiple folder="galeri" />
            <div><SubmitButton>Tambahkan ke galeri</SubmitButton></div>
          </ActionForm>
        </section>
      </div>

      <section className="section" aria-labelledby="h-list">
        <h2 id="h-list">Isi galeri ({items.length})</h2>
        <p className="muted">Urutan: angka kecil tampil duluan.</p>
        {!items.length ? <div className="card empty">Galeri masih kosong.</div> : (
          <div className="gal-list">
            {items.map((g) => {
              const m = media.get(g.mediaId);
              return (
                <div className="gal-row" key={g.id} id={`g-${g.id}`}>
                  <Thumb url={m?.url} alt="" ai={m?.aiGenerated} size={72} />
                  <ActionForm action={saveGalleryItem} className="gal-edit" compact aria-label={`Ubah foto ${g.caption}`}>
                    <input type="hidden" name="id" value={g.id} />
                    <input name="caption" defaultValue={g.caption} required maxLength={200} aria-label="Keterangan foto" />
                    <input name="sort" type="number" defaultValue={g.sort} aria-label="Urutan" />
                    <SubmitButton className="btn sm" pendingText="…">Simpan</SubmitButton>
                  </ActionForm>
                  <ConfirmForm action={deleteGalleryItem} hidden={{ id: g.id }} label="Keluarkan" className="btn ghost sm" confirmLabel="Ya, keluarkan"
                    title="Keluarkan foto dari galeri?" message="Foto tidak tampil lagi di halaman Galeri, tapi filenya tetap tersimpan di Media." />
                </div>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
