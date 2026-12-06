import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { mediaUrl } from "@/lib/content/read";
import { PageHeader, Flash, fmtDate } from "@/components/admin/ui";
import { ActionForm, ConfirmForm, SubmitButton } from "@/components/admin/form";
import { mediaRefs } from "@/components/admin/media";
import { deleteMedia, saveMediaInfo } from "../actions";

export const dynamic = "force-dynamic";

export default async function MediaEdit(props: PageProps<"/admin/media/[id]">) {
  await requireUser();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const m = (await db.select().from(s.media).where(eq(s.media.id, id)).limit(1))[0];
  if (!m) notFound();
  const refs = await mediaRefs(id);
  const url = mediaUrl(m.path);

  return (
    <>
      <PageHeader title="Detail gambar" back={{ href: "/admin/media", label: "Semua media" }} actions={<a className="btn ghost sm" href={url} target="_blank" rel="noopener">Buka file ↗</a>} />
      <Flash sp={sp} />
      <div className="grid2">
        <section className="card">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="media-big" src={url} alt={m.alt} />
          <dl className="kv" style={{ marginTop: 14 }}>
            <dt>Ukuran</dt><dd>{m.width && m.height ? `${m.width} × ${m.height} px` : "–"}</dd>
            <dt>Jenis</dt><dd>{m.mime}</dd>
            <dt>Diunggah</dt><dd>{fmtDate(m.createdAt)}</dd>
            <dt>Alamat</dt><dd className="mono">{url}</dd>
            <dt>Id</dt><dd className="mono">{m.id}</dd>
          </dl>
        </section>
        <section className="card">
          <h2>Info gambar</h2>
          <ActionForm action={saveMediaInfo} aria-label="Ubah info gambar">
            <input type="hidden" name="id" value={m.id} />
            <div className="field">
              <label htmlFor="alt">Teks alt</label>
              <textarea id="alt" name="alt" defaultValue={m.alt} maxLength={300} rows={3} />
              <span className="hint">Jelaskan isi gambar dengan singkat. Untuk ilustrasi AI, awalan &quot;Ilustrasi: &quot; ditambahkan otomatis.</span>
            </div>
            <label className="check"><input type="checkbox" name="aiGenerated" value="1" defaultChecked={m.aiGenerated} /> Ilustrasi buatan AI (label &quot;Ilustrasi AI&quot; tampil di situs)</label>
            <div className="field"><label htmlFor="credit">Kredit</label><input id="credit" name="credit" defaultValue={m.credit ?? ""} maxLength={200} /></div>
            <div><SubmitButton>Simpan info</SubmitButton></div>
          </ActionForm>
          <div className="section">
            <h3>Dipakai di</h3>
            {refs.length ? (
              <ul className="list">{refs.map((r, i) => <li key={i}><Link href={r.href}>{r.label}</Link></li>)}</ul>
            ) : <p className="muted">Tidak dipakai di mana pun.</p>}
            <div style={{ marginTop: 12 }}>
              <ConfirmForm action={deleteMedia} hidden={{ id: m.id }} label="Hapus gambar" disabled={refs.length > 0}
                title="Hapus gambar ini?" message="File gambar dihapus permanen dan tidak bisa dikembalikan." confirmLabel="Ya, hapus permanen" />
              {refs.length ? <p className="muted">Lepaskan gambar dari semua tempat di atas dulu sebelum menghapus.</p> : null}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
