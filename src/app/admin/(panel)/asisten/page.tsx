import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PageHeader, Notice } from "@/components/admin/ui";
import { agentConfigured, agentModel } from "@/lib/agent/config";
import { changesetStatus, getThread, listMessages, listThreads } from "@/lib/agent/threads";
import { changesetUrl } from "@/lib/agent/types";
import { AssistantChat } from "./AssistantChat";

export const dynamic = "force-dynamic";
export const metadata = { title: "Asisten" };

export default async function AsistenPage({ searchParams }: PageProps<"/admin/asisten">) {
  const user = await requireUser();
  const sp = await searchParams;
  const t = typeof sp.t === "string" ? sp.t : null;
  const [threads, thread] = await Promise.all([listThreads(user.id), t ? getThread(t, user.id) : null]);
  const messages = thread ? await listMessages(thread.id) : [];
  const pending = thread?.changesetId && (await changesetStatus(thread.changesetId)) === "open" ? { id: thread.changesetId, url: changesetUrl(thread.changesetId) } : null;
  const configured = agentConfigured();

  return (
    <>
      <PageHeader
        title="Asisten"
        lead="Minta tolong ubah harga menu, tambah buku, atau tulis artikel dari caption IG. Semua hasilnya jadi draf dulu dan baru tayang setelah disetujui."
      />
      {!configured ? (
        <Notice kind="bad">
          <strong>Asisten belum aktif.</strong> Server belum punya <code>ANTHROPIC_API_KEY</code>. Buat API key di{" "}
          <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noopener noreferrer">console.anthropic.com</a>, isi di file{" "}
          <code>.env</code> (lokal: <code>web/.env.local</code>) sebagai <code>ANTHROPIC_API_KEY=...</code>, lalu jalankan ulang aplikasinya.
          Opsional: <code>AGENT_MODEL</code> (sekarang <code>{agentModel()}</code>) dan <code>AGENT_MAX_BUDGET_USD</code> (batas biaya per pesan, bawaan 1).
          <br />
          Sambil menunggu, kamu tetap bisa pakai Gemini, ChatGPT, atau Claude milikmu sendiri lewat <Link href="/admin/agent">Hubungkan ke agent</Link>.
        </Notice>
      ) : null}
      {t && !thread ? <Notice kind="bad">Percakapan itu tidak ditemukan. Mungkin sudah dihapus.</Notice> : null}
      <AssistantChat
        key={thread?.id ?? "baru"}
        configured={configured}
        initialThreads={threads}
        initialThreadId={thread?.id ?? null}
        initialMessages={messages}
        initialPending={pending}
      />
    </>
  );
}
