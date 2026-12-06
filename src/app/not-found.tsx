import Link from "next/link";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: "#26301f", color: "#fff8e4", padding: 24, textAlign: "center" }}>
      <div>
        <p style={{ fontFamily: "var(--font-display)", fontSize: 72, fontWeight: 900, margin: 0 }}>404</p>
        <p>Halaman ini tidak ada. Mungkin sudah pindah meja.</p>
        <p><Link href="/" style={{ color: "#e2a33b" }}>Kembali ke beranda Kedai Madya</Link></p>
      </div>
    </main>
  );
}
