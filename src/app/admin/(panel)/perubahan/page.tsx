import Link from "next/link";
import { count, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { PREVIEW_COOKIE } from "@/lib/preview";
import { listChangesets } from "@/lib/content/changesets";
import { PageHeader, Flash, Tabs, fmtDate, spOne } from "@/components/admin/ui";
import { SOURCE_LABEL } from "@/components/admin/labels";

export const dynamic = "force-dynamic";

const STATUS = { open: "Menunggu", approved: "Disetujui", discarded: "Ditolak" } as const;
type Status = keyof typeof STATUS;

export default async function PerubahanPage(props: PageProps<"/admin/perubahan">) {
  await requireUser();
  const sp = await props.searchParams;
  const raw = spOne(sp.status) ?? "open";
  const status: Status = raw in STATUS ? (raw as Status) : "open";
  const rows = await listChangesets(status, 100);
  const users = await db.select({ id: s.users.id, name: s.users.name }).from(s.users);
  const who = (id: string | null) => users.find((u) => u.id === id)?.name ?? "–";
  const previewOn = !!(await cookies()).get(PREVIEW_COOKIE)?.value;
  const [{ n: openCount }] = await db.select({ n: count() }).from(s.changesets).where(eq(s.changesets.status, "open"));

  return (
    <>
      <PageHeader title="Perlu disetujui" lead="Usulan dari asisten dashboard dan agent luar (Gemini, ChatGPT, Claude) disimpan sebagai draf. Periksa, pratinjau di situs, lalu setujui atau tolak."
        actions={previewOn ? <a className="btn ghost sm" href="/api/preview?exit=1">Matikan pratinjau</a> : null} />
      <Flash sp={sp} />
      <Tabs current={status} items={[
        { key: "open", label: "Menunggu", href: "/admin/perubahan", count: openCount },
        { key: "approved", label: "Disetujui", href: "/admin/perubahan?status=approved" },
        { key: "discarded", label: "Ditolak", href: "/admin/perubahan?status=discarded" },
      ]} />
      {!rows.length ? (
        <div className="card empty">{status === "open" ? "Tidak ada usulan yang menunggu. Semua beres." : "Belum ada."}</div>
      ) : (
        <table className="tbl">
          <thead><tr><th scope="col">Usulan</th><th scope="col">Dari</th><th scope="col" className="num">Perubahan</th><th scope="col">Dibuat</th><th scope="col">{status === "open" ? "Status" : "Diputuskan"}</th><th scope="col"><span className="sr-only">Aksi</span></th></tr></thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/admin/perubahan/${c.id}`}><b>{c.title}</b></Link>{c.summary ? <div className="muted">{c.summary.slice(0, 140)}</div> : null}</td>
                <td>{c.client ?? SOURCE_LABEL[c.source]}<div className="muted">oleh {who(c.createdBy)}</div></td>
                <td className="num">{c.changeCount}</td>
                <td>{fmtDate(c.createdAt)}</td>
                <td>{status === "open" ? <span className="pill warn">{STATUS[status]}</span> : <>{fmtDate(c.decidedAt)}<div className="muted">oleh {who(c.decidedBy)}</div></>}</td>
                <td><Link className="btn ghost sm" href={`/admin/perubahan/${c.id}`}>{status === "open" ? "Periksa" : "Lihat"}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
