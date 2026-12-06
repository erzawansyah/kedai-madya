import Link from "next/link";
import {
  ArrowRight, ArrowUpRight, BookOpen, Box, Clock, Coffee, Globe, GraduationCap, Moon, Navigation, Newspaper, Spade, Sprout, Star, Sun, Truck, Users,
} from "lucide-react";
import { getMediaMap, getMenu, getSettings, listBooks, listPosts, listProducts, listReviews } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { ProductCard } from "@/components/site/ProductCard";
import { PostCard } from "@/components/site/PostCard";
import { VisitBlock } from "@/components/site/VisitBlock";
import { DAY } from "@/components/site/day";
import { clock, hoursLine, rupiah, score, siteUrl, stars } from "@/components/site/format";
import { pageMeta } from "@/components/site/meta";
import { openSchemaDays } from "@/components/site/hours";
import { AiImage } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const st = await getSettings();
  return pageMeta({ description: st.site.description, path: "/" });
}

const joinId = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")}, dan ${xs[xs.length - 1]}` : xs.join(""));

export default async function Home() {
  const cs = await getPreviewChangeset();
  const [settings, menu, products, reviews, posts, books] = await Promise.all([
    getSettings(), getMenu(cs), listProducts(cs), listReviews(cs), listPosts(cs), listBooks(cs),
  ]);
  const { site, hours, rating, links } = settings;
  const latest = posts.slice(0, 3);
  const media = await getMediaMap([
    ...products.map((p) => p.imageIds[0]), ...latest.map((p) => p.coverId), ...DAY.map((d) => d.photo), "seed-teras", "seed-tiang",
  ]);
  const items = menu.flatMap((c) => c.items).filter((i) => i.available);
  const minPrice = items.length ? Math.min(...items.map((i) => i.price)) : null;
  const tubruk = items.filter((i) => /tubruk/i.test(i.name));
  const minTubruk = tubruk.length ? Math.min(...tubruk.map((i) => i.price)) : null;
  const cerita = posts.find((p) => p.slug === "kedai-nanggung");
  const teras = media.get("seed-teras");
  const tiang = media.get("seed-tiang");

  const base = siteUrl();
  const openDays = openSchemaDays(hours.closedDays);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CafeOrCoffeeShop",
    name: site.name,
    description: site.description,
    url: base + "/",
    image: base + "/media/seed/halaman.webp",
    logo: base + "/brand/logo-lockup-ink.png",
    telephone: "+" + site.whatsapp,
    address: { "@type": "PostalAddress", streetAddress: site.address, addressLocality: "Kota Batu", addressRegion: "Jawa Timur", addressCountry: "ID" },
    geo: { "@type": "GeoCoordinates", latitude: site.lat, longitude: site.lng },
    hasMap: site.mapsUrl,
    // Only the days the shop actually opens (settings.hours.closedDays are regular closing days).
    openingHoursSpecification: openDays.length
      ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: openDays, opens: hours.open, closes: hours.close }]
      : undefined,
    servesCuisine: ["Kopi", "Masakan Indonesia"],
    menu: base + "/menu",
    sameAs: [`https://www.instagram.com/${site.instagram}/`],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <section className="hhero">
        <div className="wrap">
          <div className="big" aria-hidden="true">Kedai<span>Madya</span></div>
          <div className="sign">
            <span className="logo" role="img" aria-label={`Logo ${site.name}`} />
            <h1>{site.tagline}</h1>
            <p>
              {minTubruk ? `Kopi tubruk mulai ${rupiah(minTubruk)}, rak` : "Rak"} buku di atas pintu, remi tiap malam, dan kipasnya ada dua.
            </p>
            <div className="row">
              <Link className="btn" href="/menu"><Coffee aria-hidden="true" />Lihat menu</Link>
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
      </section>

      <section className="band">
        <div className="wrap">
          <div className="tiles">
            <Link className="tile t1" href="/menu">
              <span className="kick">{minPrice ? `Mulai ${rupiah(minPrice)}` : "Menu Madya"}</span>
              <h3>Menu dan harga</h3>
              <p>Tubruk, kopi susu, wedang, sampai nasi ayam laos. Pilih, lalu kirim pesanan lewat WhatsApp.</p>
              <span className="go">Lihat menu <ArrowRight aria-hidden="true" /></span>
            </Link>
            <Link className="tile t2" href="/kopi">
              <span className="kick">Madya Coffee House</span>
              <h3>Kopi Gunung Arjuno</h3>
              <p>{products.length ? `${joinId(products.map((p) => p.short))} untuk diseduh di rumah.` : "Kopi untuk diseduh di rumah."}</p>
              <span className="go">Belanja kopi <ArrowRight aria-hidden="true" /></span>
            </Link>
            {links.remi && (
              <a className="tile t3" href={links.remi} target="_blank" rel="noopener">
                <span className="kick">Aturan tongkrongan</span>
                <h3>Remi Kampung Madya</h3>
                <p>Latihan, lawan warga kedai, atau main online pakai kode meja.</p>
                <span className="go">Main remi <ArrowUpRight aria-hidden="true" /></span>
              </a>
            )}
            <a className="tile t4" href="/jelajah">
              <span className="kick">{clock(hours.open)} sampai {clock(hours.close)}</span>
              <h3>Jelajah 3D</h3>
              <p>Rekonstruksi Madya dari denah pemilik. Gulir dan habiskan satu hari di kedai.</p>
              <span className="go">Masuk <ArrowRight aria-hidden="true" /></span>
            </a>
            <Link className="tile t5" href="/rak-buku">
              <span className="kick">{books.length} judul</span>
              <h3>Rak buku</h3>
              <p>Dibaca di tempat. Ada juga menyampul buku gratis.</p>
              <span className="go">Lihat rak <ArrowRight aria-hidden="true" /></span>
            </Link>
          </div>
        </div>
      </section>

      <section className="band" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="ribbon"><Sun aria-hidden="true" /><h2>Sehari di Madya</h2><Moon aria-hidden="true" /></div>
          <div className="day">
            {DAY.map((d) => {
              const m = media.get(d.photo);
              return (
                <article key={d.time}>
                  {m && <AiImage src={m.url} alt="" ai={m.aiGenerated} loading="lazy" />}
                  <span className="t">{d.time}</span>
                  <h3>{d.title}</h3>
                  <p>{d.text}</p>
                </article>
              );
            })}
          </div>
          <div className="cta3d">
            <div>
              <h3>Mau merasakan sendiri?</h3>
              <p>Rekonstruksi 3D Madya dibangun dari denah dan foto pemilik. Gulir dari jam delapan pagi sampai jam sepuluh malam.</p>
            </div>
            <a className="btn" href="/jelajah"><Box aria-hidden="true" />Buka jelajah 3D</a>
          </div>
        </div>
      </section>

      {products.length > 0 && (
        <section className="band" style={{ background: "var(--olive)" }}>
          <div className="wrap">
            <div className="head">
              <h2 style={{ color: "#fff4d6" }}>Bawa pulang kopi Gunung Arjuno</h2>
              <p style={{ color: "#d6e2d6" }}>Kopi dari Madya Coffee House, tersedia biji utuh atau bubuk.</p>
            </div>
            <div className="prods">
              {products.map((p) => <ProductCard key={p.id} product={p} media={media} />)}
            </div>
          </div>
        </section>
      )}

      <section id="cerita" className="band">
        <div className="wrap story">
          {teras && <AiImage src={teras.url} alt={teras.alt} ai={teras.aiGenerated} loading="lazy" />}
          <div>
            <h2>Kedai nanggung yang jadi penghubung</h2>
            <p style={{ marginTop: 16, color: "var(--soft)", fontSize: 17 }}>
              Letaknya di perbatasan Batu dan Malang, dan kedai ini menyambungkan orang-orang di sekitarnya.
            </p>
            <div className="links3">
              <div>
                <span className="ico"><Truck aria-hidden="true" /></span>
                <div><h3>Belanja di jalan yang dilewati</h3><p>Kerupuk dari pabrik, ayam dan barang grosir dibeli sekali jalan dari Karangploso ke Batu.</p></div>
              </div>
              <div>
                <span className="ico"><Sprout aria-hidden="true" /></span>
                <div><h3>Titipan petani lereng Arjuno</h3><p>Petani jahe dan petani kopi menitipkan hasil panennya. Mereka mengemas sendiri, lalu dijual di kedai.</p></div>
              </div>
              <div>
                <span className="ico"><Users aria-hidden="true" /></span>
                <div><h3>Ruang untuk warga</h3><p>Diskusi, kelas, panggung terbuka, sampai sampul buku gratis. Toples kue dari bakery tetangga juga ikut mejeng di kasir.</p></div>
              </div>
            </div>
            <Link className="btn" href={cerita ? `/blog/${cerita.slug}` : "/blog"} style={{ marginTop: 22 }}>
              <BookOpen aria-hidden="true" />Baca ceritanya
            </Link>
          </div>
        </div>
      </section>

      {links.remi && (
        <section id="remi" className="band">
          <div className="wrap remi">
            <div>
              <h2>Remi Kampung Madya</h2>
              <p style={{ marginTop: 16 }}>
                Main remi sudah jadi bagian malam di Madya. Sekarang aturan tongkrongannya ada versi online, jadi bisa latihan dulu sebelum duduk semeja dengan warga.
              </p>
              <ul>
                <li><GraduationCap aria-hidden="true" /><span>Latihan satu putaran, dipandu pelan-pelan</span></li>
                <li><Users aria-hidden="true" /><span>Lawan &quot;warga kedai&quot;, 2 sampai 6 pemain</span></li>
                <li><Globe aria-hidden="true" /><span>Main online: buat meja, bagi kode, atau cari meja publik</span></li>
              </ul>
              <a className="btn" href={links.remi} target="_blank" rel="noopener"><Spade aria-hidden="true" />Main remi online</a>
            </div>
            <div className="deck" aria-hidden="true">
              <div className="pc"><small>7</small>♣</div>
              <div className="pc r"><small>A</small>♥</div>
              <div className="pc logo-card"><span /></div>
              <div className="pc r"><small>K</small>♦</div>
            </div>
          </div>
        </section>
      )}

      {reviews.length > 0 && (
        <section className="band">
          <div className="wrap">
            <div className="ribbon"><Star aria-hidden="true" /><h2>Kata warga</h2><Star aria-hidden="true" /></div>
            <div className="revs">
              {reviews.map((r) => (
                <figure key={r.id}>
                  <blockquote>“{r.text}”</blockquote>
                  <figcaption>
                    <span>{r.author}</span>
                    <span>
                      {r.source} <span role="img" aria-label={`${r.rating} dari 5 bintang`}>{stars(r.rating)}</span>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {latest.length > 0 && (
        <section className="band" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="head">
              <h2>Dari blog Madya</h2>
              <p>Cerita kedai, warga, dan kopi, dirangkum dari seri MekarHub dan akun Madya sendiri.</p>
            </div>
            <div className="posts">
              {latest.map((p) => <PostCard key={p.id} post={p} media={media} />)}
            </div>
            <div className="endcta">
              <Link className="btn" href="/blog"><Newspaper aria-hidden="true" />Semua tulisan</Link>
            </div>
          </div>
        </section>
      )}

      <VisitBlock settings={settings} photo={tiang} />
    </>
  );
}
