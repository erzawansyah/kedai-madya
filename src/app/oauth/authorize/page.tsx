import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { redirectWith, validateAuthorize } from "@/lib/mcp/oauth";
import { decide } from "./actions";
import { FrameGuard } from "./FrameGuard";
import "../../admin/admin.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Izinkan akses", robots: { index: false, follow: false } };

const PASS = ["client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "scope", "resource", "response_type"] as const;

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="adm auth" style={{ display: "grid", gridTemplateColumns: "1fr" }}>
      <main className="card">
        {/* eslint-disable-next-line @next/next/no-img-element -- same static logo as the login page */}
        <img src="/media/seed/logo.png" alt="Kedai Madya" width={64} height={64} style={{ borderRadius: "50%" }} />
        {children}
      </main>
    </div>
  );
}

export default async function AuthorizePage({ searchParams }: PageProps<"/oauth/authorize">) {
  const sp = await searchParams;
  const shown = typeof sp.error === "string" && !sp.client_id ? sp.error : null;
  if (shown) {
    return (
      <Shell>
        <h1>Tidak bisa melanjutkan</h1>
        <p className="notice bad" role="alert">{shown}</p>
      </Shell>
    );
  }

  const user = await getUser();
  if (!user) {
    const qs = new URLSearchParams();
    for (const k of PASS) if (typeof sp[k] === "string") qs.set(k, sp[k]);
    redirect(`/admin/masuk?next=${encodeURIComponent(`/oauth/authorize?${qs}`)}`);
  }

  const v = await validateAuthorize(sp, true);
  if (!v.ok && "fatal" in v) {
    return (
      <Shell>
        <h1>Tidak bisa melanjutkan</h1>
        <p className="notice bad" role="alert">{v.fatal}</p>
        <p className="muted">Kalau kamu sedang menghubungkan Gemini, ChatGPT, atau Claude, ulangi langkah dari aplikasinya. Panduannya ada di dashboard, menu <b>Hubungkan ke agent</b>.</p>
      </Shell>
    );
  }
  if (!v.ok) redirect(redirectWith(v.redirectUri, { error: v.redirectError, error_description: v.description, state: v.state }));

  const host = new URL(v.params.redirectUri).host;
  return (
    <Shell>
      <h1>Izinkan akses?</h1>
      <p>
        Izinkan <b>{v.client.name}</b> mengelola konten Kedai Madya sebagai <b>{user.name}</b>? Semua perubahan tetap jadi draf yang harus disetujui.
      </p>
      <ul className="muted" style={{ paddingLeft: 18, margin: "0 0 4px" }}>
        <li>Bisa membaca menu, produk, blog, agenda, galeri, ulasan, dan rak buku.</li>
        <li>Bisa menyiapkan draf perubahan. Tidak ada yang tayang sebelum disetujui di dashboard.</li>
        <li>Tidak bisa mengubah info kedai atau akun pengguna.</li>
      </ul>
      <p className="muted" style={{ fontSize: 13 }}>Setelah ini kamu akan diarahkan ke <span className="mono">{host}</span>. Akses bisa dicabut kapan saja di menu Hubungkan ke agent.</p>
      <FrameGuard>
        <form action={decide} className="row" style={{ marginTop: 8 }}>
          {PASS.map((k) => {
            const val = k === "client_id" ? v.params.clientId : k === "redirect_uri" ? v.params.redirectUri : typeof sp[k] === "string" ? sp[k] : "";
            return <input key={k} type="hidden" name={k} value={val} />;
          })}
          <button className="btn ghost" type="submit" name="decision" value="deny" style={{ minHeight: 44 }}>Tolak</button>
          <button className="btn accent" type="submit" name="decision" value="allow" style={{ minHeight: 44 }}>Izinkan</button>
        </form>
      </FrameGuard>
    </Shell>
  );
}
