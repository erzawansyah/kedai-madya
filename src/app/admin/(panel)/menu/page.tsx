import { requireUser } from "@/lib/auth";
import { getMenu } from "@/lib/content/read";
import { PageHeader, Flash, rupiah } from "@/components/admin/ui";
import { ActionForm, ConfirmForm, SubmitButton } from "@/components/admin/form";
import { addItem, deleteCategory, deleteItem, saveCategory, saveItem } from "./actions";

export const dynamic = "force-dynamic";

function CategoryFields({ c }: { c?: { id: string; name: string; description: string; sort: number } }) {
  const p = c ? `c-${c.id}` : "c-new";
  return (
    <>
      {c ? <input type="hidden" name="id" value={c.id} /> : null}
      <div className="row">
        <div className="field"><label htmlFor={`${p}-name`}>Nama kategori</label><input id={`${p}-name`} name="name" defaultValue={c?.name} required maxLength={60} /></div>
        <div className="field"><label htmlFor={`${p}-desc`}>Keterangan singkat</label><input id={`${p}-desc`} name="description" defaultValue={c?.description} maxLength={160} placeholder="mis. kopi tubruk dan hitam" /></div>
        <div className="field"><label htmlFor={`${p}-sort`}>Urutan</label><input id={`${p}-sort`} name="sort" type="number" defaultValue={c?.sort ?? 0} /><span className="hint">Angka kecil tampil duluan.</span></div>
      </div>
      <div><SubmitButton className="btn sm">{c ? "Simpan kategori" : "Tambah kategori"}</SubmitButton></div>
    </>
  );
}

export default async function MenuPage(props: PageProps<"/admin/menu">) {
  await requireUser();
  const sp = await props.searchParams;
  const menu = await getMenu();

  return (
    <>
      <PageHeader title="Menu" lead="Ubah nama, harga, dan label langsung di baris item, lalu tekan Simpan. Perubahan langsung tayang di halaman Menu." />
      <Flash sp={sp} />

      <details className="add card">
        <summary>+ Tambah kategori baru</summary>
        <ActionForm action={saveCategory} aria-label="Tambah kategori"><CategoryFields /></ActionForm>
      </details>

      {!menu.length ? <div className="card empty">Belum ada kategori menu.</div> : null}

      {menu.map((c) => (
        <section key={c.id} className="card menu-cat" aria-labelledby={`h-${c.id}`}>
          <div className="menu-cat-head">
            <div>
              <h2 id={`h-${c.id}`}>{c.name}</h2>
              <p className="muted" style={{ margin: "4px 0 0" }}>{c.description || "Tanpa keterangan"} · {c.items.length} item · urutan {c.sort}</p>
            </div>
            <ConfirmForm action={deleteCategory} hidden={{ id: c.id }} label="Hapus kategori" title={`Hapus kategori ${c.name}?`}
              message={c.items.length ? `Semua ${c.items.length} item di dalamnya ikut terhapus dari situs.` : "Kategori ini kosong."} />
          </div>
          <details className="add">
            <summary>Ubah nama / urutan kategori</summary>
            <ActionForm action={saveCategory} aria-label={`Ubah kategori ${c.name}`}><CategoryFields c={c} /></ActionForm>
          </details>

          {c.items.length ? (
            <div className="mrows">
              <div className="mrow mrow-head" aria-hidden><span>Urut</span><span>Nama</span><span>Harga (Rp)</span><span>Label</span><span>Status</span><span /></div>
              {c.items.map((it) => (
                <div className="mrow-wrap" key={it.id}>
                  <ActionForm action={saveItem} className="mrow" compact aria-label={`Ubah ${it.name}`}>
                    <input type="hidden" name="id" value={it.id} />
                    <input name="sort" type="number" defaultValue={it.sort} aria-label={`Urutan ${it.name}`} />
                    <input name="name" defaultValue={it.name} required maxLength={80} aria-label="Nama item" className="wide" />
                    <input name="price" inputMode="numeric" defaultValue={it.price} required aria-label={`Harga ${it.name} dalam rupiah`} title={rupiah(it.price)} />
                    <input name="tag" defaultValue={it.tag ?? ""} maxLength={40} aria-label={`Label ${it.name}`} placeholder="Label (opsional)" />
                    <label className="check"><input type="checkbox" name="available" value="1" defaultChecked={it.available} /> Tersedia</label>
                    <SubmitButton className="btn sm" pendingText="…">Simpan</SubmitButton>
                    <input name="description" defaultValue={it.description ?? ""} maxLength={240} aria-label={`Keterangan ${it.name}`} placeholder="Keterangan (opsional)" className="mrow-desc" />
                  </ActionForm>
                  <ConfirmForm action={deleteItem} hidden={{ id: it.id }} label="Hapus" title={`Hapus ${it.name}?`} message="Item ini hilang dari halaman Menu." className="btn ghost sm" />
                </div>
              ))}
            </div>
          ) : <p className="muted">Belum ada item di kategori ini.</p>}

          <details className="add">
            <summary>+ Tambah item ke {c.name}</summary>
            <ActionForm action={addItem} resetOnOk aria-label={`Tambah item ke ${c.name}`}>
              <input type="hidden" name="categoryId" value={c.id} />
              <div className="row">
                <div className="field"><label htmlFor={`n-${c.id}`}>Nama</label><input id={`n-${c.id}`} name="name" required maxLength={80} /></div>
                <div className="field"><label htmlFor={`p-${c.id}`}>Harga (Rp)</label><input id={`p-${c.id}`} name="price" inputMode="numeric" required placeholder="mis. 12000" /></div>
                <div className="field"><label htmlFor={`t-${c.id}`}>Label</label><input id={`t-${c.id}`} name="tag" maxLength={40} placeholder="mis. Favorit di Madya" /></div>
                <div className="field"><label htmlFor={`s-${c.id}`}>Urutan</label><input id={`s-${c.id}`} name="sort" type="number" placeholder="otomatis di akhir" /></div>
              </div>
              <div className="field"><label htmlFor={`d-${c.id}`}>Keterangan</label><input id={`d-${c.id}`} name="description" maxLength={240} /></div>
              <div><SubmitButton className="btn sm">Tambah item</SubmitButton></div>
            </ActionForm>
          </details>
        </section>
      ))}
    </>
  );
}
