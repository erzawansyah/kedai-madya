import Link from "next/link";
import { ArrowUpRight, ShoppingBag } from "lucide-react";
import { getMediaMap, getMenu, getSettings, listReviews } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { MenuOrder, type MenuCat } from "@/components/site/MenuOrder";
import { stars } from "@/components/site/format";
import { pageMeta } from "@/components/site/meta";
import { AiBadge, AiImage } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: "Menu dan harga",
  description: "Menu Kedai Madya lengkap dengan harga: tubruk, kopi susu, teh dan wedang, makanan, camilan. Pilih, lalu kirim pesanan lewat WhatsApp.",
  path: "/menu",
  image: "/media/seed/menu.webp",
});

export default async function MenuPage() {
  const cs = await getPreviewChangeset();
  const [settings, menu, reviews, media] = await Promise.all([getSettings(), getMenu(cs), listReviews(cs), getMediaMap(["seed-menu", "seed-jahe"])]);
  const cats: MenuCat[] = menu
    .map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      items: c.items.filter((i) => i.available).map((i) => ({ id: i.id, name: i.name, price: i.price, tag: i.tag ?? null })),
    }))
    .filter((c) => c.items.length > 0);
  const menuPhoto = media.get("seed-menu");
  const jahe = media.get("seed-jahe");
  const side = (
    <>
      <Link className="shop" href="/kopi">
        <ShoppingBag aria-hidden="true" />
        <span>
          <b>Kopi Madya untuk di rumah</b>
          <br />
          Kopi Gunung Arjuno dari Madya Coffee House
        </span>
        <ArrowUpRight aria-hidden="true" />
      </Link>
      {reviews.slice(-2).map((r) => (
        <div className="rv" key={r.id}>
          <q>{r.text}</q>
          <small>
            <span>{r.author}</span>
            <span>
              {r.source} <span role="img" aria-label={`${r.rating} dari 5 bintang`}>{stars(r.rating)}</span>
            </span>
          </small>
        </div>
      ))}
      <div className="pics">
        {jahe && <AiImage src={jahe.url} alt={jahe.alt} ai={jahe.aiGenerated} loading="lazy" />}
        {menuPhoto && <AiImage src={menuPhoto.url} alt={menuPhoto.alt} ai={menuPhoto.aiGenerated} loading="lazy" />}
      </div>
    </>
  );

  return (
    <>
      <section className="phead photo" style={menuPhoto ? { backgroundImage: `url('${menuPhoto.url}')` } : undefined}>
        <AiBadge ai={menuPhoto?.aiGenerated} />
        <div className="wrap">
          <div className="crumb"><Link href="/">Beranda</Link> / Menu</div>
          <h1>Menu Madya</h1>
          <p>Harga dari kartu menu di meja. Pilih, tentukan jam mampir, lalu kirim lewat WhatsApp.</p>
        </div>
      </section>
      <section id="menu" className="band">
        <div className="wrap">
          <div className="head">
            <h2>Menu dan harga, langsung dari kartu menu di meja</h2>
            <p>Ketuk + untuk memilih. Pilihanmu masuk ke catatan pesanan dan bisa dikirim lewat WhatsApp, lengkap dengan jam kamu mampir.</p>
          </div>
          {cats.length ? (
            <MenuOrder menu={cats} whatsapp={settings.site.whatsapp} hours={{ open: settings.hours.open, close: settings.hours.close, timezone: settings.hours.timezone, closedDays: settings.hours.closedDays ?? [] }} side={side} />
          ) : (
            <p>Menu sedang diperbarui. Tanya langsung lewat WhatsApp, ya.</p>
          )}
        </div>
      </section>
    </>
  );
}
