import Link from "next/link";

export default function PanelNotFound() {
  return (
    <div className="card" style={{ maxWidth: 560 }}>
      <h1 style={{ fontSize: 28 }}>Data tidak ditemukan</h1>
      <p>Mungkin sudah dihapus, atau alamatnya salah ketik.</p>
      <Link className="btn ghost" href="/admin">Ke beranda dashboard</Link>
    </div>
  );
}
