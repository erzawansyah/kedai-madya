import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getLive } from "@/lib/content/changesets";
import type { Event } from "@/lib/content/read";
import { PageHeader, Flash } from "@/components/admin/ui";
import { ActionForm, ConfirmForm, MediaPicker, SubmitButton } from "@/components/admin/form";
import { mediaItems } from "@/components/admin/media";
import { dateInput } from "@/components/admin/kit";
import { deleteEvent, saveEvent } from "../actions";

export const dynamic = "force-dynamic";

export default async function AgendaEdit(props: PageProps<"/admin/agenda/[id]">) {
  await requireUser();
  const { id } = await props.params;
  const sp = await props.searchParams;
  const isNew = id === "baru";
  const e = isNew ? null : ((await getLive("event", id)) as Event | null);
  if (!isNew && !e) notFound();
  const poster = await mediaItems([e?.posterId]);

  return (
    <>
      <PageHeader title={e ? e.title : "Agenda baru"} back={{ href: "/admin/agenda", label: "Semua agenda" }} />
      <Flash sp={sp} />
      <ActionForm action={saveEvent} aria-label="Form agenda">
        {e ? <input type="hidden" name="id" value={e.id} /> : null}
        <section className="card form">
          <div className="field"><label htmlFor="title">Judul acara</label><input id="title" name="title" defaultValue={e?.title} required maxLength={160} /></div>
          <div className="row">
            <div className="field"><label htmlFor="dateLabel">Waktu (teks)</label><input id="dateLabel" name="dateLabel" defaultValue={e?.dateLabel} required maxLength={60} placeholder="mis. Minggu, 15 Nov 2026, 16.00" /><span className="hint">Ditampilkan apa adanya di situs.</span></div>
            <div className="field"><label htmlFor="startsAt">Tanggal</label><input id="startsAt" name="startsAt" type="date" defaultValue={dateInput(e?.startsAt)} /><span className="hint">Untuk urutan dan menandai acara yang sudah lewat.</span></div>
          </div>
          <div className="field"><label htmlFor="description">Keterangan</label><textarea id="description" name="description" defaultValue={e?.description} maxLength={600} rows={4} /></div>
          <MediaPicker name="posterId" label="Poster" initial={poster} folder="agenda" hint="Opsional." />
          <label className="check"><input type="checkbox" name="published" value="1" defaultChecked={e?.published ?? true} /> Tayangkan di situs</label>
        </section>
        <div className="form-actions"><SubmitButton>{e ? "Simpan agenda" : "Tambah agenda"}</SubmitButton></div>
      </ActionForm>
      {e ? (
        <section className="section">
          <ConfirmForm action={deleteEvent} hidden={{ id: e.id }} label="Hapus agenda ini" title={`Hapus agenda "${e.title}"?`} message="Agenda hilang dari situs." />
        </section>
      ) : null}
    </>
  );
}
