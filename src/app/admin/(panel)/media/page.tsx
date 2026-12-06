import Link from "next/link";
import { and, count, desc, eq, like, or, type SQL } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { mediaUrl } from "@/lib/content/read";
import { PageHeader, Flash, Pager, spOne } from "@/components/admin/ui";
import { ActionForm, SubmitButton } from "@/components/admin/form";
import { uploadMedia } from "./actions";

export const dynamic = "force-dynamic";
const PAGE = 48;

export default async function MediaPage(props: PageProps<"/admin/media">) {
  await requireUser();
  const sp = await props.searchParams;
  const q = (spOne(sp.q) ?? "").trim().slice(0, 100);
  const jenis = spOne(sp.jenis) ?? "";
  const conds: SQL[] = [];
  if (q) conds.push(or(like(s.media.alt, `%${q}%`), like(s.media.path, `%${q}%`))!);
  if (jenis === "ai") conds.push(eq(s.media.aiGenerated, true));
  if (jenis === "tanpa-alt") conds.push(eq(s.media.alt, ""));
  const where = conds.length ? and(...conds) : undefined;
  const [{ n }] = await db.select({ n: count() }).from(s.media).where(where);
  const pages = Math.max(1, Math.ceil(n / PAGE));
  const page = Math.min(pages, Math.max(1, parseInt(spOne(sp.hal) ?? "1", 10) || 1));
  const rows = await db.select().from(s.media).where(where).orderBy(desc(s.media.createdAt)).limit(PAGE).offset((page - 1) * PAGE);
  const href = (p: number) => `/admin/media?${new URLSearchParams({ ...(q ? { q } : {}), ...(jenis ? { jenis } : {}), hal: String(p) })}`;

  return (
    <>
      <PageHeader title="Media" lead="Semua gambar yang dipakai di situs. Klik gambar untuk mengubah teks alt, label AI, atau kreditnya." />
      <Flash sp={sp} />

      <details className="add card">
        <summary>+ Unggah gambar</summary>
        <ActionForm action={uploadMedia} aria-label="Unggah gambar">
          <div className="field">
            <label htmlFor="files">File gambar</label>
            <input id="files" name="files" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple required />
            <span className="hint">JPG, PNG, WebP, GIF, atau AVIF. Maks 10 MB per file, total sekali unggah 12 MB.</span>
          </div>
          <div className="field">
            <label htmlFor="alt">Teks alt</label>
            <input id="alt" name="alt" maxLength={300} placeholder="Jelaskan isi gambar, mis. Segelas kopi tubruk di meja kayu" />
            <span className="hint">Dipakai pembaca layar dan mesin pencari. Kalau beberapa file, teks ini dipakai untuk semuanya.</span>
          </div>
          <div className="row">
            <div className="field"><label htmlFor="credit">Kredit</label><input id="credit" name="credit" maxLength={200} placeholder="opsional" /></div>
            <label className="check"><input type="checkbox" name="aiGenerated" value="1" /> Ini ilustrasi buatan AI</label>
          </div>
          <div><SubmitButton pendingText="Mengunggah…">Unggah</SubmitButton></div>
        </ActionForm>
      </details>

      <form className="toolbar" method="get" role="search" style={{ marginTop: 16 }}>
        <label className="sr-only" htmlFor="q">Cari media</label>
        <input id="q" type="search" name="q" defaultValue={q} placeholder="Cari teks alt atau nama file…" />
        <label className="sr-only" htmlFor="jenis">Saring</label>
        <select id="jenis" name="jenis" defaultValue={jenis}>
          <option value="">Semua gambar</option>
          <option value="ai">Ilustrasi AI</option>
          <option value="tanpa-alt">Belum ada teks alt</option>
        </select>
        <button className="btn ghost sm" type="submit">Cari</button>
        <span className="muted">{n} gambar</span>
      </form>

      {!rows.length ? <div className="card empty">Tidak ada gambar yang cocok.</div> : (
        <ul className="media-grid">
          {rows.map((m) => (
            <li key={m.id} className="media-card">
              <Link href={`/admin/media/${m.id}`}>
                <span className="img">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={mediaUrl(m.path)} alt={m.alt} loading="lazy" />
                  {m.aiGenerated ? <span className="pill ai">Ilustrasi AI</span> : null}
                </span>
                <span className="cap">{m.alt || <em className="muted">Belum ada teks alt</em>}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} href={href} />
    </>
  );
}
