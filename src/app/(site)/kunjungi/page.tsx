import Link from "next/link";
import { MessageCircle, Navigation } from "lucide-react";
import { getMediaMap, getMenu, getSettings } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { VisitBlock } from "@/components/site/VisitBlock";
import { WA_HELLO, clock, instagramUrl, tzLabel, waLink } from "@/components/site/format";
import { pageMeta } from "@/components/site/meta";
import { AiBadge } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { site, hours } = await getSettings();
  return pageMeta({
    title: "Kunjungi",
    description: `${site.address}. Buka ${hours.days.toLowerCase()} ${clock(hours.open)}–${clock(hours.close)} ${tzLabel(hours.timezone)}. Rute, patokan, dan cara sampai ke Kedai Madya.`,
    path: "/kunjungi",
    image: "/media/seed/tiang.webp",
  });
}

export default async function KunjungiPage() {
  const cs = await getPreviewChangeset();
  const [settings, menu, media] = await Promise.all([getSettings(), getMenu(cs), getMediaMap(["seed-tiang"])]);
  const { site, hours } = settings;
  const tiang = media.get("seed-tiang");
  // Items sold only in the morning are marked "(Pagi)" on the menu card.
  const morning = menu.flatMap((c) => c.items).filter((i) => i.available && /\(pagi\)/i.test(i.name));

  return (
    <>
      <section className="phead photo" style={tiang ? { backgroundImage: `url('${tiang.url}')` } : undefined}>
        <AiBadge ai={tiang?.aiGenerated} />
        <div className="wrap">
          <div className="crumb"><Link href="/">Beranda</Link> / Kunjungi</div>
          <h1>Kunjungi Madya</h1>
          <p>{site.address}. Di perbatasan Batu dan Malang.</p>
        </div>
      </section>
      <VisitBlock settings={settings} photo={tiang} />
      <section className="band">
        <div className="wrap two">
          <div>
            <h2>Jam buka</h2>
            <table className="hours" style={{ marginTop: 18 }}>
              <tbody>
                <tr><td>{hours.days}</td><td>{clock(hours.open)}–{clock(hours.close)} {tzLabel(hours.timezone)}</td></tr>
                {morning.map((i) => (
                  <tr key={i.id}><td>{i.name.replace(/\s*\(pagi\)/i, "")}</td><td>pagi saja</td></tr>
                ))}
              </tbody>
            </table>
            <p style={{ marginTop: 14, color: "var(--soft)" }}>
              {hours.note ?? "Sesekali kedai tutup untuk kegiatan, misalnya camping bersama."} Kabarnya diumumkan di{" "}
              <a href={instagramUrl(site.instagram)} target="_blank" rel="noopener">Instagram @{site.instagram}</a>.
            </p>
          </div>
          <div>
            <h2>Sampai di sana</h2>
            <ol className="steps" style={{ marginTop: 18 }}>
              <li><div><b>Cari papan bulat &quot;{site.name}&quot;</b><br />Neon box di tiang depan, di pinggir Jl. Raya Tegalgondo.</div></li>
              <li><div><b>Parkir di depan</b><br />Motor berjajar di sisi kiri dan kanan area depan.</div></li>
              <li><div><b>Masuk lewat jalan kerikil</b><br />Halaman beratap, lalu pintu masuk di sisi kiri. Kasir ada di paling belakang.</div></li>
            </ol>
            <div className="endcta" style={{ justifyContent: "flex-start" }}>
              <a className="btn" href={site.routeUrl} target="_blank" rel="noopener"><Navigation aria-hidden="true" />Rute Google Maps</a>
              <a className="btn ghost" href={waLink(site.whatsapp, WA_HELLO)} target="_blank" rel="noopener"><MessageCircle aria-hidden="true" />WhatsApp</a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
