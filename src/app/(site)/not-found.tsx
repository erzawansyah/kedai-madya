import Link from "next/link";

export default function NotFound() {
  return (
    <section className="band">
      <div className="wrap" style={{ maxWidth: 720 }}>
        <h1 style={{ fontSize: "clamp(52px,8vw,96px)" }}>Halaman ini nggak ada</h1>
        <p style={{ marginTop: 16, fontSize: 18 }}>Mungkin tautannya sudah lama, atau isinya sudah dipindah. Coba mulai lagi dari beranda atau menu.</p>
        <div className="endcta" style={{ justifyContent: "flex-start" }}>
          <Link className="btn" href="/">Ke beranda</Link>
          <Link className="btn ghost" href="/menu">Lihat menu</Link>
        </div>
      </div>
    </section>
  );
}
