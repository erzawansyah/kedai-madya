import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getLive } from "@/lib/content/changesets";
import type { Product } from "@/lib/content/read";
import { PageHeader, Flash } from "@/components/admin/ui";
import { ActionForm, ConfirmForm, MediaPicker, SubmitButton, TitleSlug } from "@/components/admin/form";
import { mediaItems } from "@/components/admin/media";
import { deleteProduct, saveProduct } from "../actions";

export const dynamic = "force-dynamic";

export default async function ProdukEdit(props: PageProps<"/admin/produk/[id]">) {
  await requireUser();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const isNew = id === "baru";
  const p = isNew ? null : ((await getLive("product", id)) as Product | null);
  if (!isNew && !p) notFound();
  const images = await mediaItems(p?.imageIds ?? []);

  return (
    <>
      <PageHeader title={p ? p.name : "Produk baru"} back={{ href: "/admin/produk", label: "Semua produk" }}
        actions={p ? <a className="btn ghost sm" href={`/kopi/${p.slug}`} target="_blank" rel="noopener">Lihat di situs ↗</a> : null} />
      <Flash sp={sp} />
      <ActionForm action={saveProduct} aria-label="Form produk">
        {p ? <input type="hidden" name="id" value={p.id} /> : null}
        <section className="card form">
          <h2>Info utama</h2>
          <TitleSlug titleName="name" titleLabel="Nama produk" defaultTitle={p?.name} defaultSlug={p?.slug} maxTitle={100} slugPrefix="/kopi/" />
          <div className="row">
            <div className="field"><label htmlFor="short">Nama pendek</label><input id="short" name="short" defaultValue={p?.short} required maxLength={40} placeholder="mis. Arabica" /></div>
            <div className="field"><label htmlFor="badge">Badge</label><input id="badge" name="badge" defaultValue={p?.badge} required maxLength={20} placeholder="mis. MEDIUM" /></div>
            <div className="field"><label htmlFor="weight">Berat</label><input id="weight" name="weight" defaultValue={p?.weight} required maxLength={30} placeholder="mis. 500 gr" /></div>
            <div className="field"><label htmlFor="roast">Roasting</label><input id="roast" name="roast" defaultValue={p?.roast} required maxLength={40} placeholder="mis. Medium roast" /></div>
          </div>
          <div className="row">
            <div className="field"><label htmlFor="price">Harga (Rp)</label><input id="price" name="price" inputMode="numeric" defaultValue={p?.price} required placeholder="mis. 130000 atau Rp130.000" /></div>
            <div className="field"><label htmlFor="shopeeUrl">Link Shopee</label><input id="shopeeUrl" name="shopeeUrl" type="url" defaultValue={p?.shopeeUrl ?? ""} placeholder="https://shopee.co.id/…" /></div>
            <div className="field"><label htmlFor="sort">Urutan</label><input id="sort" name="sort" type="number" defaultValue={p?.sort ?? 0} /></div>
          </div>
          <div className="field"><label htmlFor="lead">Deskripsi</label><textarea id="lead" name="lead" defaultValue={p?.lead} required maxLength={600} rows={4} /></div>
          <label className="check"><input type="checkbox" name="published" value="1" defaultChecked={p?.published ?? true} /> Tampilkan di situs</label>
        </section>
        <section className="card form">
          <h2>Rasa dan spesifikasi</h2>
          <div className="row">
            <div className="field"><label htmlFor="notes">Catatan rasa</label><textarea id="notes" name="notes" defaultValue={p?.notes.join("\n")} rows={5} /><span className="hint">Satu catatan per baris.</span></div>
            <div className="field"><label htmlFor="fit">Cocok untuk</label><textarea id="fit" name="fit" defaultValue={p?.fit.join("\n")} rows={5} /><span className="hint">Satu per baris, mis. V60 atau tubruk.</span></div>
          </div>
          <div className="field">
            <label htmlFor="specs">Spesifikasi</label>
            <textarea id="specs" name="specs" defaultValue={p?.specs.map((x) => `${x.label} | ${x.value}`).join("\n")} rows={6} className="mono" />
            <span className="hint">Satu per baris dengan format <span className="mono">Label | Isi</span>, mis. <span className="mono">Ketinggian | 1.400 mdpl</span>.</span>
          </div>
        </section>
        <section className="card form">
          <MediaPicker name="imageIds" label="Foto produk" initial={images} multiple folder="produk" hint="Foto pertama jadi foto utama. Geser urutannya dengan tombol panah." />
        </section>
        <div className="form-actions"><SubmitButton>{p ? "Simpan produk" : "Tambah produk"}</SubmitButton></div>
      </ActionForm>
      {p ? (
        <section className="section">
          <ConfirmForm action={deleteProduct} hidden={{ id: p.id }} label="Hapus produk ini" title={`Hapus ${p.name}?`} message="Produk hilang dari halaman Kopi. Fotonya tetap ada di Media." />
        </section>
      ) : null}
    </>
  );
}
