import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listEvents, getMediaMap } from "@/lib/content/read";
import { PageHeader, Flash, Thumb, Empty, fmtDay } from "@/components/admin/ui";
import { ConfirmForm } from "@/components/admin/form";
import { deleteEvent } from "./actions";

export const dynamic = "force-dynamic";

export default async function AgendaPage(props: PageProps<"/admin/agenda">) {
  await requireUser();
  const sp = await props.searchParams;
  const events = await listEvents(null, true);
  const media = await getMediaMap(events.map((e) => e.posterId));
  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");
  return (
    <>
      <PageHeader title="Agenda" lead="Acara di Madya: jagongan, diskusi, nobar, dan lainnya." actions={<Link className="btn" href="/admin/agenda/baru">+ Tambah agenda</Link>} />
      <Flash sp={sp} />
      {!events.length ? <Empty action={<Link className="btn" href="/admin/agenda/baru">Tambah agenda pertama</Link>}>Belum ada agenda.</Empty> : (
        <table className="tbl">
          <thead><tr><th scope="col">Poster</th><th scope="col">Acara</th><th scope="col">Waktu</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>
            {events.map((e) => {
              const m = media.get(e.posterId ?? "");
              const past = e.startsAt ? new Date(e.startsAt) < today : false;
              return (
                <tr key={e.id}>
                  <td><Thumb url={m?.url} alt="" ai={m?.aiGenerated} /></td>
                  <td><Link href={`/admin/agenda/${e.id}`}><b>{e.title}</b></Link></td>
                  <td>{e.dateLabel}<div className="muted">{e.startsAt ? fmtDay(e.startsAt) : "tanpa tanggal"}</div></td>
                  <td>
                    {e.published ? <span className="pill ok">Tayang</span> : <span className="pill">Disembunyikan</span>}{" "}
                    {past ? <span className="pill">Sudah lewat</span> : null}
                  </td>
                  <td>
                    <div className="inline-actions">
                      <Link className="btn ghost sm" href={`/admin/agenda/${e.id}`}>Ubah</Link>
                      <ConfirmForm action={deleteEvent} hidden={{ id: e.id }} label="Hapus" className="btn ghost sm" title={`Hapus agenda "${e.title}"?`} message="Agenda hilang dari situs." />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
