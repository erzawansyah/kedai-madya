import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { ENTITY_KEYS, CONTENT } from "@/lib/content/registry";
import { PageHeader, Pager, fmtDate, spOne } from "@/components/admin/ui";
import { OP_LABEL } from "@/components/admin/labels";
import { entityName, revisionLink } from "./format";

export const dynamic = "force-dynamic";
const PAGE = 40;
const EXTRA = ["settings", "media", "user"];

export default async function RiwayatPage(props: PageProps<"/admin/riwayat">) {
  await requireUser();
  const sp = await props.searchParams;
  const entity = spOne(sp.jenis) ?? "";
  const valid = (ENTITY_KEYS as string[]).includes(entity) || EXTRA.includes(entity);
  const where = valid ? eq(s.revisions.entity, entity) : undefined;
  const [{ n }] = await db.select({ n: count() }).from(s.revisions).where(where);
  const pages = Math.max(1, Math.ceil(n / PAGE));
  const page = Math.min(pages, Math.max(1, parseInt(spOne(sp.hal) ?? "1", 10) || 1));
  const rows = await db.select().from(s.revisions).where(where).orderBy(desc(s.revisions.at), desc(s.revisions.id)).limit(PAGE).offset((page - 1) * PAGE);
  const users = await db.select({ id: s.users.id, name: s.users.name }).from(s.users);
  const who = (id: string | null) => users.find((u) => u.id === id)?.name ?? "–";
  const qs = (p: number) => `/admin/riwayat?${new URLSearchParams({ ...(valid ? { jenis: entity } : {}), hal: String(p) })}`;

  return (
    <>
      <PageHeader title="Riwayat" lead="Setiap perubahan isi situs tercatat di sini, lengkap dengan isi sebelum dan sesudahnya." />
      <form className="toolbar" method="get" role="search">
        <label className="sr-only" htmlFor="jenis">Jenis</label>
        <select id="jenis" name="jenis" defaultValue={valid ? entity : ""}>
          <option value="">Semua jenis</option>
          {ENTITY_KEYS.map((k) => <option key={k} value={k}>{CONTENT[k].label}</option>)}
          <option value="media">Media</option>
          <option value="settings">Pengaturan</option>
          <option value="user">Pengguna</option>
        </select>
        <button className="btn ghost sm" type="submit">Saring</button>
      </form>
      {!rows.length ? <div className="card empty">Belum ada riwayat.</div> : (
        <div className="card">
          <ul className="list">
            {rows.map((r) => {
              const link = revisionLink(r);
              return (
                <li key={r.id} style={{ display: "block" }}>
                  <div>
                    <b>{(OP_LABEL as Record<string, string>)[r.op] ?? r.op}</b> {entityName(r.entity)}
                    {link ? <> · <Link href={link.href}>{link.label}</Link></> : null}
                    <span className="meta"> · {who(r.userId)} · {fmtDate(r.at)}</span>
                    {r.changesetId ? <> · <Link className="meta" href={`/admin/perubahan/${r.changesetId}`}>dari usulan yang disetujui</Link></> : null}
                  </div>
                  <details className="json">
                    <summary>Lihat data sebelum / sesudah</summary>
                    <div className="two">
                      <div><span className="k">Sebelum</span><pre className="code">{r.before ? JSON.stringify(r.before, null, 2) : "(belum ada)"}</pre></div>
                      <div><span className="k">Sesudah</span><pre className="code">{r.after ? JSON.stringify(r.after, null, 2) : "(dihapus)"}</pre></div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <Pager page={page} pages={pages} href={qs} />
    </>
  );
}
