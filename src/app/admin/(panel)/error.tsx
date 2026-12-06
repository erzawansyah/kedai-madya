"use client";
import Link from "next/link";

/** Friendly fallback for unexpected errors inside the dashboard. */
export default function PanelError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="card" role="alert" style={{ maxWidth: 560 }}>
      <h1 style={{ fontSize: 28 }}>Ada yang tidak beres</h1>
      <p>Permintaan tadi gagal diproses. Data yang sudah tersimpan tetap aman. Coba sekali lagi; kalau masih gagal, hubungi pengelola teknis.</p>
      <div className="adm-actions">
        <button type="button" className="btn" onClick={() => retry()}>Coba lagi</button>
        <Link className="btn ghost" href="/admin">Ke beranda dashboard</Link>
      </div>
    </div>
  );
}
