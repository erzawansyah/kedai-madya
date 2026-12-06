import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { getChangeset, type ChangeDetail, changesetSnapshot } from "@/lib/content/changesets";
import { getMediaMap, type MediaInfo } from "@/lib/content/read";
import { PageHeader, Flash, Notice, Thumb, fmtDate, fmtDay, rupiah } from "@/components/admin/ui";
import { ConfirmForm } from "@/components/admin/form";
import { fieldLabel, MEDIA_FIELDS, OP_LABEL, PRICE_FIELDS, SOURCE_LABEL, publicPathFor } from "@/components/admin/labels";
import { approve, discard, dropChange } from "../actions";

export const dynamic = "force-dynamic";

const HIDDEN = new Set(["id", "createdAt", "sourceId"]);
const DATE_FIELDS = new Set(["publishedAt", "startsAt"]);
type Ctx = { media: Map<string, MediaInfo>; cats: Map<string, string> };

const isEmpty = (v: unknown) => v == null || v === "" || (Array.isArray(v) && !v.length);
const same = (k: string, a: unknown, b: unknown) =>
  DATE_FIELDS.has(k) && a != null && b != null ? +new Date(a as string) === +new Date(b as string) : JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Render one field value in a human way. */
function Val({ k, v, ctx }: { k: string; v: unknown; ctx: Ctx }): ReactNode {
  if (isEmpty(v)) return <span className="muted">(kosong)</span>;
  if (typeof v === "boolean") return v ? "Ya" : "Tidak";
  if (PRICE_FIELDS.has(k) && typeof v === "number") return rupiah(v);
  if (DATE_FIELDS.has(k)) return fmtDay(v as string);
  if (k === "categoryId" && typeof v === "string") return ctx.cats.get(v) ?? v;
  if (k === "rating" && typeof v === "number") return `${"★".repeat(v)} (${v})`;
  if (MEDIA_FIELDS.has(k)) {
    const ids = Array.isArray(v) ? (v as string[]) : [String(v)];
    return (
      <span className="thumbs">
        {ids.map((id) => { const m = ctx.media.get(id); return m ? <Thumb key={id} url={m.url} alt={m.alt} ai={m.aiGenerated} size={56} /> : <span key={id} className="mono">{id} (belum ada)</span>; })}
      </span>
    );
  }
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x === "string")) return (v as string[]).join(", ");
    return (v as Record<string, unknown>[]).map((x) => (x && typeof x === "object" ? `${x.label ?? x.key ?? ""}: ${x.value ?? ""}` : String(x))).join("\n");
  }
  if (typeof v === "object") return JSON.stringify(v);
  const str = String(v);
  if (str.length > 500) return <details><summary>{str.slice(0, 160)}… (lihat semua)</summary>{str}</details>;
  return str;
}

/** How a change relates to the rest of the changeset. `newItem` is the 1-based number of the earlier
 * "create" in this changeset that made the row; `base` is that row's state just before this change. */
type Rel = { newItem: number | null; base: Record<string, unknown> | null; gone: boolean };

function relations(changes: ChangeDetail[]): Rel[] {
  const made = new Map<string, { n: number; state: Record<string, unknown> }>();
  return changes.map((c, i) => {
    const key = `${c.entity}:${c.entityId}`;
    const m = made.get(key);
    if (c.op === "create") { made.set(key, { n: i + 1, state: { ...c.data } }); return { newItem: null, base: null, gone: false }; }
    if (m) {
      const base = { ...m.state };
      if (c.op === "update") m.state = { ...m.state, ...c.data };
      else made.delete(key);
      return { newItem: m.n, base, gone: false };
    }
    return { newItem: null, base: c.before, gone: c.op === "update" && !c.before };
  });
}

function titleOf(c: ChangeDetail, rel: Rel) {
  const row = { ...(rel.base ?? c.before ?? {}), ...(c.op === "delete" ? {} : c.data) } as Record<string, unknown>;
  return String(row.title ?? row.name ?? row.author ?? row.caption ?? c.entityId);
}

function OpPill({ c, rel }: { c: ChangeDetail; rel: Rel }) {
  if (rel.gone) return <span className="pill bad">Sudah dihapus di situs</span>;
  if (rel.newItem && c.op === "update") return <span className="pill ok">Bagian dari item baru #{rel.newItem}</span>;
  if (rel.newItem && c.op === "delete") return <span className="pill bad">Batalkan item baru #{rel.newItem}</span>;
  return <span className={`pill ${c.op === "create" ? "ok" : c.op === "delete" ? "bad" : "warn"}`}>{OP_LABEL[c.op]}</span>;
}

function ChangeBody({ c, rel, ctx }: { c: ChangeDetail; rel: Rel; ctx: Ctx }) {
  if (c.op === "create") {
    const keys = Object.keys(c.data).filter((k) => !HIDDEN.has(k) && !isEmpty(c.data[k]));
    return <dl className="kv">{keys.map((k) => <FragmentKV key={k} k={fieldLabel(c.entity, k)}><Val k={k} v={c.data[k]} ctx={ctx} /></FragmentKV>)}</dl>;
  }
  if (c.op === "delete" && rel.newItem) return <p className="muted">Item baru #{rel.newItem} di usulan ini tidak jadi ditambahkan ke situs.</p>;
  if (c.op === "delete") {
    if (!c.before) return <p className="muted">Data ini sudah tidak ada di situs.</p>;
    const keys = Object.keys(c.before).filter((k) => !HIDDEN.has(k) && !isEmpty(c.before![k])).slice(0, 8);
    return (
      <>
        <p><b>Yang akan dihapus dari situs:</b></p>
        <dl className="kv">{keys.map((k) => <FragmentKV key={k} k={fieldLabel(c.entity, k)}><Val k={k} v={c.before![k]} ctx={ctx} /></FragmentKV>)}</dl>
      </>
    );
  }
  if (rel.gone) return <p className="notice bad">Data ini sudah dihapus dari situs, jadi tidak ada yang bisa diubah. Buang perubahan ini dulu, baru usulan bisa disetujui.</p>;
  const base = rel.base ?? {};
  const keys = Object.keys(c.data).filter((k) => !HIDDEN.has(k));
  const changed = keys.filter((k) => !same(k, base[k], c.data[k]));
  const intro = rel.newItem ? <p className="muted" style={{ marginTop: 0 }}>Melengkapi item baru #{rel.newItem} di usulan ini, sebelum tayang.</p> : null;
  if (!changed.length) return <>{intro}<p className="muted">{rel.newItem ? "Isinya sama dengan item baru itu." : "Isinya sama dengan yang sudah tayang."}</p></>;
  return (
    <>
    {intro}
    <div className="diff">
      {changed.map((k) => (
        <div className="diff-row" key={k}>
          <span className="k">{fieldLabel(c.entity, k)}</span>
          <span className="vals">
            <del aria-label="sebelum"><Val k={k} v={base[k]} ctx={ctx} /></del>
            <ins aria-label="sesudah"><Val k={k} v={c.data[k]} ctx={ctx} /></ins>
          </span>
        </div>
      ))}
    </div>
    </>
  );
}

function FragmentKV({ k, children }: { k: string; children: ReactNode }) {
  return <><dt>{k}</dt><dd>{children}</dd></>;
}

export default async function PerubahanDetail(props: PageProps<"/admin/perubahan/[id]">) {
  await requireUser();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const cs = await getChangeset(id);
  if (!cs) notFound();

  const mediaIds: string[] = [];
  for (const c of cs.changes) for (const row of [c.data, c.before ?? {}]) for (const k of MEDIA_FIELDS) {
    const v = (row as Record<string, unknown>)[k];
    if (typeof v === "string") mediaIds.push(v); else if (Array.isArray(v)) mediaIds.push(...v.filter((x): x is string => typeof x === "string"));
  }
  const [media, cats, users] = await Promise.all([
    getMediaMap(mediaIds),
    db.select({ id: s.menuCategories.id, name: s.menuCategories.name }).from(s.menuCategories),
    db.select({ id: s.users.id, name: s.users.name }).from(s.users),
  ]);
  // categories created inside this changeset
  const catMap = new Map(cats.map((c) => [c.id, c.name]));
  for (const c of cs.changes) if (c.entity === "menuCategory" && typeof c.data.name === "string") catMap.set(c.entityId, c.data.name);
  const ctx: Ctx = { media, cats: catMap };
  const who = (uid: string | null) => users.find((u) => u.id === uid)?.name ?? "–";

  const first = cs.changes[0];
  const to = first ? publicPathFor(first.entity, first.op === "delete" ? null : { ...(first.before ?? {}), ...first.data }, first.entityId) : "/";
  const open = cs.status === "open";
  const rels = relations(cs.changes);
  const goneCount = rels.filter((r) => r.gone).length;
  // ?stale=1 is set by the approve action when it fails with 409 (new changes staged, or a target row vanished)
  const stale = sp.stale === "1" && typeof sp.err === "string";

  return (
    <>
      <PageHeader title={cs.title} back={{ href: "/admin/perubahan", label: "Semua usulan" }}
        lead={<>{cs.client ?? SOURCE_LABEL[cs.source]} · oleh {who(cs.createdBy)} · {fmtDate(cs.createdAt)}</>} />
      {stale ? null : <Flash sp={sp} />}

      {cs.summary ? <div className="card"><p style={{ margin: 0, whiteSpace: "pre-wrap" }}>{cs.summary}</p></div> : null}

      <section className="card" aria-label="Keputusan" style={{ marginTop: 16 }}>
        {stale ? (
          <div style={{ marginBottom: 12 }}>
            <Notice kind="bad">
              <b>Belum disetujui.</b> {String(sp.err)}{" "}
              Halaman ini sudah menampilkan isi terbaru; tinjau lagi rinciannya di bawah, lalu setujui. Kalau ragu,{" "}
              <a href={`/admin/perubahan/${encodeURIComponent(cs.id)}`}>muat ulang halaman</a>.
            </Notice>
          </div>
        ) : null}
        {open && goneCount ? (
          <div style={{ marginBottom: 12 }}>
            <Notice kind="bad">{goneCount} perubahan mengarah ke data yang sudah dihapus di situs. Buang perubahan itu dulu, baru usulan bisa disetujui.</Notice>
          </div>
        ) : null}
        {open ? (
          <>
            <p style={{ marginTop: 0 }}>{cs.changes.length} perubahan menunggu. Belum ada yang tayang sampai kamu menyetujuinya.</p>
            <div className="decide">
              {cs.changes.length ? <a className="btn ghost" href={`/api/preview?cs=${encodeURIComponent(cs.id)}&to=${encodeURIComponent(to)}`} target="_blank" rel="noopener">Pratinjau di situs ↗</a> : null}
              <ConfirmForm action={approve} hidden={{ id: cs.id, snap: changesetSnapshot(cs.changes.map((c) => c.id)) }} label="Setujui & tayangkan" className="btn accent" danger={false} confirmLabel="Ya, tayangkan"
                disabled={!cs.changes.length} title="Setujui dan tayangkan?" message={`${cs.changes.length} perubahan langsung tampil di situs. Isi sebelumnya tetap tercatat di Riwayat.`} />
              <ConfirmForm action={discard} hidden={{ id: cs.id }} label="Tolak" className="btn ghost" confirmLabel="Ya, tolak"
                title="Tolak usulan ini?" message="Semua perubahan di usulan ini dibuang dan situs tidak berubah." />
            </div>
            <p className="muted" style={{ marginBottom: 0 }}>Pratinjau membuka situs dengan perubahan ini (hanya terlihat olehmu). Matikan lewat tombol &quot;Matikan pratinjau&quot; di halaman daftar.</p>
          </>
        ) : (
          <p style={{ margin: 0 }}>
            {cs.status === "approved" ? <span className="pill ok">Disetujui</span> : <span className="pill bad">Ditolak</span>}{" "}
            {fmtDate(cs.decidedAt)} oleh {who(cs.decidedBy)}.
          </p>
        )}
      </section>

      <section className="section" aria-labelledby="h-ch">
        <h2 id="h-ch">Rincian perubahan</h2>
        {!cs.changes.length ? <div className="card empty">Usulan ini kosong.</div> : null}
        {cs.changes.map((c, i) => (
          <article key={c.id} className={`card change op-${c.op}`}>
            <div className="change-head">
              <div>
                <OpPill c={c} rel={rels[i]} />{" "}
                <span className="muted">{c.entityLabel} · #{i + 1}</span>
                <h3>{titleOf(c, rels[i])}</h3>
              </div>
              {open ? (
                <ConfirmForm action={dropChange} hidden={{ cs: cs.id, changeId: c.id }} label="Buang perubahan ini" className="btn ghost sm" confirmLabel="Ya, buang"
                  title="Buang perubahan ini?" message="Hanya perubahan ini yang dibuang. Sisanya tetap menunggu persetujuan." />
              ) : null}
            </div>
            <ChangeBody c={c} rel={rels[i]} ctx={ctx} />
          </article>
        ))}
      </section>
    </>
  );
}
