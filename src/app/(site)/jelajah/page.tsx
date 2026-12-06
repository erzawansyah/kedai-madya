/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { BookOpen, Clock, Coffee, Fan, HandCoins, MapPin, Moon, Mouse, Navigation, Spade, Sun, Utensils, Wifi } from "lucide-react";
import { getMediaMap, getSettings, listBooks } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { JelajahBoot } from "@/components/site/JelajahBoot";
import { hoursLine, score, stars } from "@/components/site/format";
import { pageMeta } from "@/components/site/meta";
import { AiImage } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: "Jelajah 3D",
  description: "Rekonstruksi 3D Kedai Madya dari denah dan foto pemilik. Gulir dari jam 08.00 sampai 22.00.",
  path: "/jelajah",
  image: "/media/seed/garasi.webp",
});

const LABELS: [string, string][] = [
  ["neon", "neon box"], ["parkir", "parkir motor"], ["terpal", "halaman berterpal"], ["teras", "teras"], ["rak", "rak buku gantung"],
  ["kasir", "kasir & dapur terbuka"], ["mandi", "kamar mandi"], ["mushola", "mushola, kamar, gudang"], ["jalan", "jalan ke belakang"], ["sawah", "sawah"],
];

export default async function JelajahPage() {
  const cs = await getPreviewChangeset();
  const [settings, books] = await Promise.all([getSettings(), listBooks(cs)]);
  const shelf = books.filter((b) => b.onShelf);
  const media = await getMediaMap([...shelf.map((b) => b.coverId), "seed-ruang", "seed-papan", "seed-diskusi", "seed-menu"]);
  const { site, hours, rating, links } = settings;
  const m = (id: string) => media.get(id);
  // The scene colours the 3D book spines from this list (scene.js reads #booksData).
  const booksData = shelf.map((b) => ({
    t: b.title,
    a: b.authors.join(", "),
    c: b.spineColor ?? "#7a766d",
    img: b.coverId ? media.get(b.coverId)?.url ?? null : null,
  }));
  const ruang = m("seed-ruang");
  const papan = m("seed-papan");
  const diskusi = m("seed-diskusi");
  const menuPhoto = m("seed-menu");

  return (
    <>
      <JelajahBoot />
      <img data-asset="logo" src="/brand/logo-stacked-ink.png" alt="" hidden />
      <section id="hari" aria-label={`Sehari di ${site.name}`}>
        <div className="stage" id="stage">
          <div className="photo-bg" aria-hidden="true" />
          <canvas
            id="gl"
            role="img"
            aria-label="Rekonstruksi 3D Kedai Madya: garasi terbuka dengan rak buku tinggi, dua kipas angin, kursi besi toska, dan papan nama bulat di tiang"
          />
          <div className="rail" aria-hidden="true">
            <div className="clock hand" id="clock">08.00</div>
            <div className="bar"><b id="barfill" /></div>
            <ol id="railList">
              <span className="fill" id="railfill" />
              <li>08.00 berjemur</li><li>10.00 rak buku</li><li>13.00 pesan</li><li>16.00 duduk lama</li><li>19.00 lampu nyala</li><li>22.00 tutup</li>
            </ol>
          </div>
          <div className="hero">
            <div className="sign" data-enter="">
              <span className="logo" role="img" aria-label={`Logo ${site.name}`} />
              <h1>{site.tagline}</h1>
              <p>Rak buku di atas pintu, kopi tubruk, dan kipasnya ada dua. Gulir pelan-pelan, kita habiskan satu hari di sini.</p>
              <div className="row">
                <Link className="btn" href="/menu"><Coffee aria-hidden="true" />Pilih menu, pesan via WA</Link>
                <a className="btn ghost" href={site.routeUrl} target="_blank" rel="noopener"><Navigation aria-hidden="true" />Buka rute</a>
              </div>
              <div className="meta">
                <span><Clock aria-hidden="true" />{hoursLine(hours)}</span>
                {rating.count > 0 && (
                  <span>
                    <span className="stars" aria-hidden="true">{stars(rating.score)}</span>
                    {score(rating.score)} dari {rating.count} ulasan {rating.source}
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="cards" id="cards">
            <article className="card">
              <div className="time"><Sun aria-hidden="true" /><span className="hand">08.00</span></div>
              <h3>Kopag dulu, sambil berjemur</h3>
              <p>
                Parkir motor di depan, lalu duduk di halaman paving di bawah terpal krem. Di depan dinding berjendela merah muda ada kursi dan meja, lalu sofa toska. Ada satu rak pot sukulen, dan deretan lidah buaya jadi pembatas. Papan “Sudah Buka” berdiri di atas kerikil. Nasi kuning cuma ada pagi.
              </p>
              <div className="rv"><q>mantepp buat berjemur di pagi hari + ngopss</q><small><span>Brdkari bungsu</span><span>Ulasan Google ★★★★★</span></small></div>
              <div className="rv"><q>Rasa legit dan rekomen cocok buat kopag</q><small><span>sakas bestera pradana</span><span>Ulasan Google</span></small></div>
            </article>
            <article className="card">
              <div className="time"><BookOpen aria-hidden="true" /><span className="hand">10.00</span></div>
              <h3>Masuk, lalu balik badan: rak buku di atas pintu</h3>
              <p>Rak kayu panjang di atas siku-siku putih membentang di atas pintu masuk, penuh buku. Idenya dari rak besar di film Harry Potter. Mau ambil? Pakai tangga lipat.</p>
              {ruang && (
                <div className="thumb"><AiImage src={ruang.url} alt={ruang.alt} ai={ruang.aiGenerated} small loading="lazy" /><span>Aslinya: rak memanjang di atas pintu, lampu sorot, meja kayu.</span></div>
              )}
            </article>
            <article className="card">
              <div className="time"><HandCoins aria-hidden="true" /><span className="hand">13.00</span></div>
              <h3>Jalan terus ke belakang: kasir dan dapur terbuka</h3>
              <p>
                Pesan dan bayar di konter L paling belakang, dapurnya kelihatan. Toples kerupuk berjejer di meja kasir. Kerupuk dan ayamnya dibeli dari pabrik dan grosir yang dilewati di jalan Karangploso–Batu, supaya harganya tetap miring.
              </p>
              <blockquote className="quote">
                “Kita kan jualnya di harganya yang cukup miring… kalau sebisa mungkin tanpa mengurangi kualitas.”
                <cite>Fajar Dwi Ariffandhi, pemilik, di video MekarHub</cite>
              </blockquote>
              {papan && (
                <div className="thumb"><AiImage src={papan.url} alt={papan.alt} ai={papan.aiGenerated} small loading="lazy" /><span>Ada papan tulis “menu hari ini” juga, isinya ganti-ganti.</span></div>
              )}
            </article>
            <article className="card">
              <div className="time"><Wifi aria-hidden="true" /><span className="hand">16.00</span></div>
              <h3>Duduk lama juga nggak apa-apa</h3>
              <p>Meja panjang di kiri, meja kecil di kanan, kopi di cangkir ayam jago, buku dari rak. Ada warga Madya yang menyampul buku gratis, buku koleksi kedai atau buku yang kamu bawa sendiri.</p>
              <div className="rv">
                <q>Tempat dan suasana sederhana cocok buat nongkrong, Wifi-nya kenceng, menunya punya ciri khas bikin kesan pengen ke sana terus</q>
                <small><span>Mas Lukah</span><span>Ulasan Google ★★★★★</span></small>
              </div>
            </article>
            <article className="card">
              <div className="time"><Moon aria-hidden="true" /><span className="hand">19.00</span></div>
              <h3>Lampu nyala, obrolan makin panjang</h3>
              <p>
                Lampu teras dan neon box menyala. Malam di Madya sering jadi ruang kumpul: diskusi Women Ngalam Bergerak, Jagalan, panggung terbuka Parrhesia, sampai belajar bahasa Inggris bareng tanpa takut salah grammar. Yang lain cukup main remi.
              </p>
              {links.remi && (
                <a className="btn" href={links.remi} target="_blank" rel="noopener" style={{ marginTop: 14 }}><Spade aria-hidden="true" />Coba Remi Madya online</a>
              )}
              {diskusi && (
                <div className="thumb"><AiImage src={diskusi.url} alt={diskusi.alt} ai={diskusi.aiGenerated} small loading="lazy" /><span>Jadwal acaranya diumumkan di Instagram @{site.instagram}.</span></div>
              )}
            </article>
            <article className="card">
              <div className="time"><Fan aria-hidden="true" /><span className="hand">22.00</span></div>
              <h3>Tutup jam sepuluh. Besok buka lagi jam delapan.</h3>
              <p>Di belakang Madya cuma ada sawah, jadi malamnya sunyi. Kalau sudah kebayang, pilih menunya dari sekarang, kirim lewat WhatsApp, terus mampir.</p>
              <div className="row" style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 16 }}>
                <Link className="btn" href="/menu"><Utensils aria-hidden="true" />Lihat menu &amp; harga</Link>
                <Link className="btn ghost" href="/kunjungi"><MapPin aria-hidden="true" />Cara ke sana</Link>
              </div>
            </article>
          </div>
          <div className="labels" aria-hidden="true">
            {LABELS.map(([k, v]) => <span key={k} className="lab" data-lab={k}>{v}</span>)}
          </div>
          <div className="hint" aria-hidden="true"><Mouse aria-hidden="true" />Gulir untuk menjalani harinya</div>
        </div>
      </section>
      <img id="menuPhoto" src={menuPhoto?.url ?? "/media/seed/menu.webp"} alt="" hidden />
      <section className="band">
        <div className="wrap">
          <div className="cta3d">
            <div>
              <h3>Sudah kebayang rasanya?</h3>
              <p>Pilih menunya, kirim lewat WhatsApp, terus mampir ke Tegalgondo.</p>
            </div>
            <div className="row" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link className="btn" href="/menu"><Utensils aria-hidden="true" />Lihat menu</Link>
              <Link className="btn ghost" href="/kunjungi"><MapPin aria-hidden="true" />Cara ke sana</Link>
            </div>
          </div>
        </div>
      </section>
      {/* Plain hidden element (not a <script>) so it is also present after client-side navigation. */}
      <div id="booksData" hidden>{JSON.stringify(booksData)}</div>
    </>
  );
}
