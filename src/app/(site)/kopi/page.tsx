import Link from "next/link";
import { getMediaMap, listProducts } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { ProductCard } from "@/components/site/ProductCard";
import { pageMeta } from "@/components/site/meta";
import { AiBadge } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: "Kopi Gunung Arjuno",
  description: "Kopi Gunung Arjuno dari Madya Coffee House: Arabica, Robusta, dan Houseblend, biji utuh atau bubuk. Beli lewat Shopee atau tanya via WhatsApp.",
  path: "/kopi",
  image: "/media/seed/prod_arabica.webp",
});

/** Brewing guide from the static site; maps brew methods to the products that suit them. */
const BREW_GUIDE: [string, string][] = [
  ["Manual brew / V60", "Arabica"],
  ["Es kopi susu", "Robusta, Houseblend"],
  ["Tubruk", "Ketiganya"],
  ["Espresso / latte", "Houseblend"],
  ["French press", "Arabica, Houseblend (giling kasar)"],
  ["Vietnam drip", "Robusta"],
];

export default async function KopiPage() {
  const cs = await getPreviewChangeset();
  const products = await listProducts(cs);
  const media = await getMediaMap(products.map((p) => p.imageIds[0]));
  const jahe = (await getMediaMap(["seed-jahe"])).get("seed-jahe");
  return (
    <>
      <section className="phead photo" style={jahe ? { backgroundImage: `url('${jahe.url}')` } : undefined}>
        <AiBadge ai={jahe?.aiGenerated} />
        <div className="wrap">
          <div className="crumb"><Link href="/">Beranda</Link> / Kopi</div>
          <h1>Kopi Gunung Arjuno</h1>
          <p>Madya Coffee House menjual kopi Gunung Arjuno lewat Shopee. Bisa juga tanya dulu lewat WhatsApp.</p>
        </div>
      </section>
      <section className="band">
        <div className="wrap">
          {products.length ? (
            <div className="prods">
              {products.map((p) => <ProductCard key={p.id} product={p} media={media} />)}
            </div>
          ) : (
            <p>Belum ada produk yang tayang. Mampir dulu ke kedai, ya.</p>
          )}
        </div>
      </section>
      {products.length >= 3 && (
        <section className="band" style={{ paddingTop: 0 }}>
          <div className="wrap two">
            <div>
              <h2>Pilih yang mana?</h2>
              <p style={{ marginTop: 14, fontSize: 18 }}>
                Suka seduh manual dan rasa yang manis bersih? Arabica. Suka es kopi susu yang tebal? Robusta. Ingin satu kopi untuk semua cara seduh? Houseblend.
              </p>
            </div>
            <div>
              <table className="spec">
                <tbody>
                  {BREW_GUIDE.map(([k, v]) => (
                    <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
