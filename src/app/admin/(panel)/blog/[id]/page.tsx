import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getLive } from "@/lib/content/changesets";
import type { Post } from "@/lib/content/read";
import { PageHeader, Flash } from "@/components/admin/ui";
import { ActionForm, ConfirmForm, MarkdownField, MediaPicker, SubmitButton, TitleSlug } from "@/components/admin/form";
import { mediaItems } from "@/components/admin/media";
import { dateInput } from "@/components/admin/kit";
import { deletePost, savePost } from "../actions";

export const dynamic = "force-dynamic";

export default async function BlogEdit(props: PageProps<"/admin/blog/[id]">) {
  await requireUser();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const isNew = id === "baru";
  const p = isNew ? null : ((await getLive("post", id)) as Post | null);
  if (!isNew && !p) notFound();
  const [cover, header] = await Promise.all([mediaItems([p?.coverId]), mediaItems([p?.headerPhotoId])]);

  return (
    <>
      <PageHeader title={p ? p.title : "Artikel baru"} back={{ href: "/admin/blog", label: "Semua artikel" }}
        actions={p?.published ? <a className="btn ghost sm" href={`/blog/${p.slug}`} target="_blank" rel="noopener">Lihat di situs ↗</a> : null} />
      <Flash sp={sp} />
      <ActionForm action={savePost} aria-label="Form artikel">
        {p ? <input type="hidden" name="id" value={p.id} /> : null}
        <section className="card form">
          <TitleSlug defaultTitle={p?.title} defaultSlug={p?.slug} slugPrefix="/blog/" />
          <div className="field">
            <label htmlFor="excerpt">Ringkasan</label>
            <textarea id="excerpt" name="excerpt" defaultValue={p?.excerpt} required maxLength={300} rows={2} />
            <span className="hint">Satu-dua kalimat yang muncul di daftar blog dan saat dibagikan.</span>
          </div>
          <div className="row">
            <div className="field"><label htmlFor="dateLabel">Tanggal (teks)</label><input id="dateLabel" name="dateLabel" defaultValue={p?.dateLabel} required maxLength={40} placeholder="mis. 21 September 2026" /><span className="hint">Ditampilkan apa adanya.</span></div>
            <div className="field"><label htmlFor="publishedAt">Tanggal terbit</label><input id="publishedAt" name="publishedAt" type="date" defaultValue={dateInput(p?.publishedAt)} /><span className="hint">Untuk mengurutkan artikel.</span></div>
          </div>
        </section>
        <section className="card form">
          <MarkdownField name="body" label="Isi artikel" defaultValue={p?.body} required
            hint={<>Markdown: <span className="mono">## Subjudul</span>, <span className="mono">**tebal**</span>, <span className="mono">[teks](https://link)</span>, baris kosong untuk paragraf baru.</>} />
          <div className="field">
            <label htmlFor="source">Sumber</label>
            <input id="source" name="source" defaultValue={p?.source ?? ""} maxLength={400} placeholder="mis. Video MekarHub, September 2026" />
            <span className="hint">Dari mana fakta di artikel ini. Isi kalau ada.</span>
          </div>
        </section>
        <section className="card form">
          <div className="grid2">
            <MediaPicker name="coverId" label="Gambar sampul" initial={cover} folder="blog"
              hint="Muncul di daftar blog. Kalau ilustrasi AI, label Ilustrasi AI tampil otomatis." />
            <MediaPicker name="headerPhotoId" label="Foto header" initial={header} folder="blog" hint="Foto asli di atas artikel (opsional)." />
          </div>
          <div className="checks">
            <label className="check"><input type="checkbox" name="published" value="1" defaultChecked={p?.published ?? false} /> Tayangkan di situs</label>
            <label className="check"><input type="checkbox" name="featured" value="1" defaultChecked={p?.featured ?? false} /> Jadikan artikel unggulan</label>
          </div>
        </section>
        <div className="form-actions"><SubmitButton>{p ? "Simpan artikel" : "Simpan artikel baru"}</SubmitButton></div>
      </ActionForm>
      {p ? (
        <section className="section">
          <ConfirmForm action={deletePost} hidden={{ id: p.id }} label="Hapus artikel ini" title={`Hapus "${p.title}"?`} message="Artikel hilang dari situs. Gambarnya tetap ada di Media." />
        </section>
      ) : null}
    </>
  );
}
