"use client";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Snippet } from "./CopyButton";
import { useFreshToken } from "./TokenContext";

const PLACEHOLDER = "TOKEN_KAMU";

type Tab = { id: string; label: string; body: ReactNode };

function Tabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(0);
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    let next = i;
    if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = tabs.length - 1;
    else return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  }
  return (
    <div>
      <div className="agt-tabs" role="tablist" aria-label="Pilih aplikasi AI">
        {tabs.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            id={`${base}-tab-${t.id}`}
            aria-controls={`${base}-panel-${t.id}`}
            aria-selected={i === active}
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t, i) => (
        <div key={t.id} role="tabpanel" id={`${base}-panel-${t.id}`} aria-labelledby={`${base}-tab-${t.id}`} hidden={i !== active} className="agt-panel" tabIndex={0}>
          {t.body}
        </div>
      ))}
    </div>
  );
}

function Section({ title, badge, children }: { title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <section className="agt-sec">
      <h3>{title} {badge}</h3>
      {children}
    </section>
  );
}

const Unverified = ({ children }: { children: ReactNode }) => <p className="agt-warn"><b>Belum kami pastikan:</b> {children}</p>;

export function Guides({ mcpUrl, notPublic }: { mcpUrl: string; notPublic: boolean }) {
  const { token } = useFreshToken();
  const tk = token ?? PLACEHOLDER;
  const tokenNote = token
    ? <p className="muted">Contoh di bawah sudah memakai token yang baru kamu buat.</p>
    : <p className="muted">Ganti <code>{PLACEHOLDER}</code> dengan token dari bagian <a href="#token">Token akses pribadi</a> di bawah. Begitu kamu membuat token, contoh ini terisi otomatis.</p>;

  const geminiCliJson = JSON.stringify({ mcpServers: { madya: { httpUrl: mcpUrl, headers: { Authorization: `Bearer ${tk}` }, timeout: 30000 } } }, null, 2);
  const geminiCliOauthJson = JSON.stringify({ mcpServers: { madya: { httpUrl: mcpUrl } } }, null, 2);
  const antigravityJson = JSON.stringify({ mcpServers: { madya: { serverUrl: mcpUrl, headers: { Authorization: `Bearer ${tk}` } } } }, null, 2);
  const claudeMcpJson = JSON.stringify({ mcpServers: { madya: { type: "http", url: mcpUrl, headers: { Authorization: "Bearer ${MADYA_TOKEN}" } } } }, null, 2);

  const loginStep = (
    <li>Saat diminta masuk, akan terbuka halaman Kedai Madya. Masuk dengan akun dashboard kamu, baca ringkasannya, lalu klik <b>Izinkan</b>.</li>
  );

  const gemini: ReactNode = (
    <>
      <p>Ada beberapa cara menghubungkan Gemini. Pilih sesuai yang kamu pakai sehari-hari. Untuk aplikasi Gemini di browser atau HP, kamu tidak perlu token: cukup masuk dan klik Izinkan.</p>

      <Section title="1. Aplikasi Gemini (gemini.google.com)" badge={<span className="pill">tanpa token</span>}>
        <Unverified>
          menurut halaman bantuan Google (dicek 6 Desember 2026), fitur <i>Custom apps</i> baru tersedia untuk pengguna berusia 18+ yang <b>berada di Amerika Serikat</b>, memakai <b>akun Google pribadi</b> (bukan akun kantor/sekolah Workspace), dengan Gemini Apps history aktif, dan hanya dalam bahasa Inggris. Kami belum tahu apakah sudah bisa dipakai dari Indonesia. Kalau menu di langkah 2 tidak muncul, pakai cara 2 atau 3 di bawah.
        </Unverified>
        <ol className="agt-steps">
          <li>Buka <b>gemini.google.com</b> di komputer. Aplikasi hanya bisa ditambahkan lewat web, tapi setelah itu ikut bisa dipakai di aplikasi HP.</li>
          <li>Buka <b>Settings</b> di bagian bawah, lalu <b>Connected Apps</b>. Kalau tidak ada, buka <b>Personal Intelligence</b> dulu, baru <b>Connected Apps</b>.</li>
          <li>Di bagian <b>Custom apps</b>, pilih <b>Add a custom app</b>.</li>
          <li>Tempel alamat server ini lalu pilih <b>Next</b>:
            <Snippet code={mcpUrl} label="Alamat server MCP" />
          </li>
          {loginStep}
          <li>Untuk memakainya, ketik <b>@</b> di kolom chat lalu pilih aplikasi Kedai Madya. Gemini akan minta konfirmasi setiap kali mau menulis sesuatu.</li>
        </ol>
        <p className="muted">Server ini mendukung pendaftaran otomatis (Dynamic Client Registration), jadi bagian <i>Advanced features</i> untuk client ID/secret bisa dibiarkan kosong. Untuk memutus: buka <b>More details</b> pada aplikasinya, lalu <b>Disconnect</b> atau <b>Remove app</b>, atau cabut di bagian <a href="#aplikasi">Aplikasi terhubung</a>.</p>
        <details className="agt-more">
          <summary>Untuk pengembang: Gemini Apps Developer Mode</summary>
          <p>Buka <b>gemini.google.com/devmode</b> (atau Settings, lalu Gemini Apps Developer Mode). Pilih <b>Choose an app</b>, lalu <b>+ Create new</b>, tempel alamat server, setujui dialog keamanan, klik <b>Connect</b>, lalu <b>Save your custom app</b>. Tab <i>Tool schemas</i> dan <i>Event Log</i> berguna untuk mengecek tool yang terbaca. Jenis akun yang boleh memakai mode ini belum disebutkan Google.</p>
        </details>
      </Section>

      <Section title="2. Gemini CLI (terminal)" badge={<span className="pill">token atau login</span>}>
        <Unverified>
          menurut dokumentasi Gemini CLI, sejak 18 Juni 2026 Gemini CLI digantikan Antigravity CLI untuk pengguna gratis dan Google One. Pengguna API key berbayar dan enterprise tampaknya masih bisa memakainya. Kalau kamu pengguna gratis, langsung ke cara 3.
        </Unverified>
        <ol className="agt-steps">
          <li>Pasang Gemini CLI (butuh Node.js):
            <Snippet code="npm install -g @google/gemini-cli" label="Terminal" />
          </li>
          <li>Buat token di bagian <a href="#token">Token akses pribadi</a> (beri nama mis. &ldquo;Gemini CLI&rdquo;), lalu jalankan:
            <Snippet code={`gemini mcp add --transport http --scope user --header "Authorization: Bearer ${tk}" madya ${mcpUrl}`} label="Terminal" />
            Atau tulis manual di <code>~/.gemini/settings.json</code>:
            <Snippet code={geminiCliJson} label="~/.gemini/settings.json" />
          </li>
          <li>Jalankan <code>gemini</code>, lalu ketik <code>/mcp</code> untuk memastikan server <b>madya</b> terhubung dan tool-nya muncul.</li>
        </ol>
        {tokenNote}
        <details className="agt-more">
          <summary>Tanpa token (login lewat browser)</summary>
          <p>Hapus bagian <code>headers</code>. Gemini CLI akan mendeteksi bahwa server butuh login dan mendaftar sendiri. Jalankan <code>/mcp auth madya</code>, browser akan terbuka ke halaman izin Kedai Madya. Cara ini butuh browser di komputer yang sama, jadi tidak jalan lewat SSH.</p>
          <Snippet code={geminiCliOauthJson} label="~/.gemini/settings.json" />
        </details>
      </Section>

      <Section title="3. Antigravity (penerus Gemini CLI)" badge={<span className="pill">token atau login</span>}>
        <ol className="agt-steps">
          <li>Buka konfigurasi MCP. Di aplikasi Antigravity: menu <b>…</b>, lalu <b>MCP Servers</b>, <b>Manage MCP Servers</b>, <b>View raw config</b>. Atau edit langsung <code>~/.gemini/config/mcp_config.json</code>.</li>
          <li>Tambahkan server <b>madya</b>:
            <Snippet code={antigravityJson} label="mcp_config.json" />
            Antigravity memakai <code>serverUrl</code>, bukan <code>httpUrl</code>.
          </li>
          <li>Di Antigravity CLI ketik <code>/mcp</code>, atau dari terminal jalankan <code>agy mcp list</code>, untuk mengecek koneksi.</li>
        </ol>
        {tokenNote}
        <p className="muted">Tanpa token juga bisa: hapus <code>headers</code>. Server akan berstatus <i>[Auth Needed]</i>; pilih server itu, lalu <b>Authenticate</b>, dan setujui di halaman izin Kedai Madya.</p>
        <Unverified>perintah instalasi Antigravity CLI tidak tercantum di halaman dokumentasi yang kami cek. Ikuti petunjuk instalasi resmi di antigravity.google.</Unverified>
      </Section>

      <Section title="Gemini Enterprise (Google Cloud)">
        <p className="muted">Khusus admin Google Cloud dan butuh client ID serta secret dari penyedia identitas. Server ini hanya mendukung pendaftaran otomatis tanpa secret, jadi jalur ini belum didukung.</p>
      </Section>
    </>
  );

  const chatgpt: ReactNode = (
    <>
      <p>ChatGPT tersambung lewat login (OAuth), tanpa token. ChatGPT tidak punya pilihan untuk menempel token atau header sendiri.</p>
      <Section title="Paket yang bisa">
        <ul className="agt-steps">
          <li><b>Business, Enterprise, dan Edu</b>: bisa membaca dan menulis draf, hanya di ChatGPT versi web. Di workspace Business, admin mungkin perlu mengizinkannya dulu (Workspace settings, lalu Permissions &amp; Roles).</li>
          <li><b>Pro</b>: hanya bisa membaca (tool baca saja), tidak bisa membuat draf.</li>
        </ul>
        <Unverified>apakah paket Plus dan Free bisa memakai server MCP sendiri. Halaman bantuan OpenAI tidak menyebutkannya.</Unverified>
      </Section>
      <Section title="Langkah">
        <ol className="agt-steps">
          <li>Buka <b>chatgpt.com/plugins</b> (Plugins).</li>
          <li>Pilih tombol <b>+</b>, lalu <b>Add custom MCP server</b>.</li>
          <li>Isi nama, mis. <b>Kedai Madya</b>, dan deskripsi singkat. Di bagian <b>Connection</b>, isi <b>Server URL</b>:
            <Snippet code={mcpUrl} label="Server URL" />
          </li>
          <li>Pada autentikasi, pilih <b>OAuth</b>. Client ID dan secret biarkan kosong; ChatGPT akan mendaftar otomatis.</li>
          <li>Centang <b>I understand and want to continue</b>, pilih <b>Create as a plugin</b>, periksa daftar tool yang terbaca, lalu pasang (install) plugin-nya.</li>
          {loginStep}
          <li>Di chat baru, aktifkan plugin Kedai Madya. ChatGPT akan minta konfirmasi sebelum menjalankan tool yang menulis draf.</li>
        </ol>
        <p className="muted">Tampilan lama: <b>Settings</b>, lalu <b>Apps</b>, <b>Create</b> (admin workspace: Workspace settings, lalu Apps, Create). Isi alamat yang sama, pilih OAuth, lalu <b>Scan Tools</b> dan <b>Create</b>. Developer Mode tidak perlu dinyalakan.</p>
      </Section>
    </>
  );

  const claude: ReactNode = (
    <>
      <p>Claude bisa tersambung lewat login (OAuth) atau token. Bisa dipakai di claude.ai, Claude Desktop, dan Claude Code.</p>
      <Section title="claude.ai dan Claude Desktop" badge={<span className="pill">login atau token</span>}>
        <p className="muted">Tersedia di paket Free, Pro, Max, Team, dan Enterprise. Paket Free dibatasi satu custom connector.</p>
        <ol className="agt-steps">
          <li>Buka <b>Customize</b>, lalu <b>Connectors</b>.</li>
          <li>Klik <b>+ Add</b>, lalu <b>Add custom connector</b>.</li>
          <li>Tempel alamat server lalu klik <b>Continue</b>:
            <Snippet code={mcpUrl} label="Alamat server MCP" />
          </li>
          <li>Pastikan namanya, mis. <b>Kedai Madya</b>.</li>
          <li>Pilih cara masuk:
            <ul>
              <li><b>OAuth</b> (disarankan): pilih <i>Automatic registration</i> atau <i>Claude&apos;s OAuth client</i>. Setelah klik <b>Add</b>, halaman izin Kedai Madya terbuka: masuk lalu klik <b>Izinkan</b>.</li>
              <li><b>API key</b>: tempel token dari bagian <a href="#token">Token akses pribadi</a>, lalu pada <i>Send as</i> pilih <b>Authorization: Bearer</b>.</li>
            </ul>
          </li>
          <li>Klik <b>Add</b>. Di chat, aktifkan connector Kedai Madya dari menu alat.</li>
        </ol>
        <p className="muted">Paket Team/Enterprise: Owner menambahkannya dulu di <b>Organization settings</b>, lalu <b>Connectors</b>, <b>Add</b>, arahkan ke <b>Custom</b>, pilih <b>Web</b>. Setelah itu anggota menyambungkan dari Customize, lalu Connectors.</p>
      </Section>
      <Section title="Claude Code (terminal)" badge={<span className="pill">token atau login</span>}>
        <ol className="agt-steps">
          <li>Dengan token:
            <Snippet code={`claude mcp add --transport http --scope user madya ${mcpUrl} --header "Authorization: Bearer ${tk}"`} label="Terminal" />
          </li>
          <li>Atau tanpa token, lalu login lewat browser dengan <code>/mcp</code> di dalam Claude Code (atau <code>claude mcp login madya</code>):
            <Snippet code={`claude mcp add --transport http --scope user madya ${mcpUrl}`} label="Terminal" />
          </li>
          <li>Untuk satu proyek, simpan di <code>.mcp.json</code> dan taruh tokennya di variabel lingkungan <code>MADYA_TOKEN</code> (jangan ditulis langsung di file yang ikut di-commit). Kolom <code>&quot;type&quot;: &quot;http&quot;</code> wajib ada:
            <Snippet code={claudeMcpJson} label=".mcp.json" />
          </li>
        </ol>
        {tokenNote}
      </Section>
    </>
  );

  return (
    <>
      {notPublic ? (
        <p className="notice" role="note">
          Alamat ini belum HTTPS publik (mungkin masih di komputer lokal). Aplikasi Gemini, ChatGPT, dan claude.ai hanya bisa tersambung ke alamat publik HTTPS (port 443). Untuk uji coba di komputer ini, pakai Gemini CLI, Antigravity, atau Claude Code.
        </p>
      ) : null}
      <Tabs tabs={[{ id: "gemini", label: "Gemini", body: gemini }, { id: "chatgpt", label: "ChatGPT", body: chatgpt }, { id: "claude", label: "Claude", body: claude }]} />
    </>
  );
}
