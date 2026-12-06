import Link from "next/link";
import { headers } from "next/headers";
import { and, desc, eq, isNull, or, gt } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { Notice, PageHeader, fmtDate } from "@/components/admin/ui";
import { mcpUrl as toMcpUrl, originFromHeaders } from "@/lib/mcp/origin";
import { revokeToken } from "./actions";
import { CopyButton } from "./CopyButton";
import { Guides } from "./Guides";
import { TokenCreator } from "./TokenCreator";
import { TokenProvider } from "./TokenContext";
import "./agent.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hubungkan ke agent" };

const STATUS: Record<string, { kind: "ok" | "bad"; text: string }> = {
  "token-dicabut": { kind: "ok", text: "Token sudah dicabut. Aplikasi yang memakainya tidak bisa tersambung lagi." },
  "app-dicabut": { kind: "ok", text: "Akses aplikasi sudah dicabut." },
  gagal: { kind: "bad", text: "Gagal mencabut. Token tidak ditemukan atau bukan milikmu." },
};

function RevokeForm({ id, label, what }: { id: string; label: string; what: string }) {
  return (
    <form action={revokeToken}>
      <input type="hidden" name="id" value={id} />
      <button className="btn danger sm agt-tap" type="submit" aria-label={`${label} ${what}`}>{label}</button>
    </form>
  );
}

export default async function AgentPage({ searchParams }: PageProps<"/admin/agent">) {
  const user = await requireUser();
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? STATUS[sp.status] : undefined;
  const origin = originFromHeaders(await headers());
  const mcpUrl = toMcpUrl(origin);
  const llmsUrl = `${origin}/llms.txt`;
  const notPublic = !origin.startsWith("https://"); // web apps need public HTTPS

  const scope = user.role === "owner" ? undefined : eq(s.apiTokens.userId, user.id);
  const active = and(isNull(s.apiTokens.revokedAt), or(isNull(s.apiTokens.expiresAt), gt(s.apiTokens.expiresAt, new Date())));
  const rows = await db
    .select({ id: s.apiTokens.id, name: s.apiTokens.name, kind: s.apiTokens.kind, prefix: s.apiTokens.prefix, createdAt: s.apiTokens.createdAt, lastUsedAt: s.apiTokens.lastUsedAt, expiresAt: s.apiTokens.expiresAt, userId: s.apiTokens.userId, owner: s.users.name, client: s.oauthClients.name })
    .from(s.apiTokens)
    .innerJoin(s.users, eq(s.users.id, s.apiTokens.userId))
    .leftJoin(s.oauthClients, eq(s.oauthClients.id, s.apiTokens.clientId))
    .where(scope ? and(active, scope) : active)
    .orderBy(desc(s.apiTokens.createdAt));
  const personal = rows.filter((r) => r.kind === "personal");
  const apps = rows.filter((r) => r.kind === "oauth");
  const showOwner = user.role === "owner";

  return (
    <TokenProvider>
      <PageHeader
        title="Hubungkan ke agent"
        lead="Sambungkan Gemini, ChatGPT, atau Claude ke dashboard ini, lalu kelola menu, blog, agenda, dan konten lain cukup lewat chat."
      />
      {status ? <Notice kind={status.kind}>{status.text}</Notice> : null}

      <div className="notice agt-gap" role="note">
        <b>Semua perubahan dari agent masuk sebagai draf.</b> Tidak ada yang langsung tayang di situs. Kamu atau pemilik kedai tetap meninjau, melihat pratinjau, lalu menyetujuinya di <Link href="/admin/perubahan">Perlu disetujui</Link>. Info kedai dan akun pengguna tidak bisa diubah lewat agent.
      </div>

      <section className="card agt-gap" aria-labelledby="alamat-h">
        <h2 id="alamat-h">Alamat server</h2>
        <div className="agt-kv">
          <div>
            <span className="agt-k">Server MCP</span>
            <div className="agt-url"><code className="mono">{mcpUrl}</code><CopyButton text={mcpUrl} label="Salin alamat" /></div>
            <span className="muted agt-small">Tempel alamat ini di aplikasi AI kamu. Jenis koneksinya Streamable HTTP.</span>
          </div>
          <div>
            <span className="agt-k">llms.txt</span>
            <div className="agt-url"><a className="mono" href={llmsUrl} target="_blank" rel="noopener">{llmsUrl}</a><CopyButton text={llmsUrl} /></div>
            <span className="muted agt-small">Ringkasan situs untuk dibaca AI. Isinya hanya informasi publik, tanpa akses menulis.</span>
          </div>
        </div>
      </section>

      <section className="card agt-gap" aria-labelledby="panduan-h">
        <h2 id="panduan-h">Panduan per aplikasi</h2>
        <Guides mcpUrl={mcpUrl} notPublic={notPublic} />
        <div className="agt-sec">
          <h3>Setelah tersambung, coba perintah seperti ini</h3>
          <ul className="agt-steps">
            <li>&ldquo;Pakai Kedai Madya: tampilkan ringkasan situs.&rdquo;</li>
            <li>&ldquo;Lihat daftar agenda Kedai Madya, lalu buat draf agenda baru: [judul, tanggal, jam, keterangan].&rdquo;</li>
            <li>&ldquo;Ubah deskripsi menu [nama menu] jadi: [teks baru]. Setelah itu kirim untuk disetujui.&rdquo;</li>
          </ul>
          <p className="muted agt-small">Agent akan memberi tautan ke halaman peninjauan. Draf baru tayang setelah disetujui.</p>
        </div>
      </section>

      <section className="card agt-gap" aria-labelledby="token-h" id="token">
        <h2 id="token-h">Token akses pribadi</h2>
        <p className="muted">Dipakai Gemini CLI, Antigravity, Claude Code, atau opsi &ldquo;API key&rdquo; di Claude. Aplikasi Gemini dan ChatGPT tidak butuh token, cukup login. Satu token per aplikasi supaya mudah dicabut.</p>
        <TokenCreator />
        <h3 className="agt-gap">Token aktif</h3>
        {personal.length ? (
          <div className="agt-scroll">
            <table className="tbl">
              <thead><tr><th scope="col">Nama</th><th scope="col">Awalan</th>{showOwner ? <th scope="col">Pemilik</th> : null}<th scope="col">Dibuat</th><th scope="col">Terakhir dipakai</th><th scope="col"><span className="agt-sr">Aksi</span></th></tr></thead>
              <tbody>
                {personal.map((t) => (
                  <tr key={t.id}>
                    <td>{t.name}</td>
                    <td><code className="mono">{t.prefix}…</code></td>
                    {showOwner ? <td>{t.userId === user.id ? "Kamu" : t.owner}</td> : null}
                    <td>{fmtDate(t.createdAt)}</td>
                    <td>{t.lastUsedAt ? fmtDate(t.lastUsedAt) : <span className="muted">belum pernah</span>}</td>
                    <td><RevokeForm id={t.id} label="Cabut" what={`token ${t.name}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty">Belum ada token aktif.</p>}
      </section>

      <section className="card agt-gap" aria-labelledby="aplikasi-h" id="aplikasi">
        <h2 id="aplikasi-h">Aplikasi terhubung</h2>
        <p className="muted">Aplikasi yang tersambung lewat login (OAuth), mis. Gemini, ChatGPT, atau claude.ai. Akses berlaku 30 hari dan diperbarui otomatis selama aplikasinya masih dipakai.</p>
        {apps.length ? (
          <div className="agt-scroll">
            <table className="tbl">
              <thead><tr><th scope="col">Aplikasi</th>{showOwner ? <th scope="col">Akun</th> : null}<th scope="col">Token terakhir diperbarui</th><th scope="col">Terakhir dipakai</th><th scope="col"><span className="agt-sr">Aksi</span></th></tr></thead>
              <tbody>
                {apps.map((t) => (
                  <tr key={t.id}>
                    <td>{t.client ?? t.name}</td>
                    {showOwner ? <td>{t.userId === user.id ? "Kamu" : t.owner}</td> : null}
                    <td>{fmtDate(t.createdAt)}</td>
                    <td>{t.lastUsedAt ? fmtDate(t.lastUsedAt) : <span className="muted">belum pernah</span>}</td>
                    <td><RevokeForm id={t.id} label="Putuskan" what={`aplikasi ${t.client ?? t.name}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty">Belum ada aplikasi yang tersambung lewat login.</p>}
      </section>
    </TokenProvider>
  );
}
