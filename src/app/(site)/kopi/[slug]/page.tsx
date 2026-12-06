import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, ShoppingBag } from "lucide-react";
import { getMediaMap, getProduct, getSettings, listProducts } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { ProductCard } from "@/components/site/ProductCard";
import { ProductGallery, type GalleryImage } from "@/components/site/ProductGallery";
import { rupiah, waLink } from "@/components/site/format";
import { pageMeta } from "@/components/site/meta";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const cs = await getPreviewChangeset();
  const p = await getProduct(slug, cs);
  // Unpublished products are visible only inside a preview.
  if (!p || (!p.published && !cs)) return null;
  return { p, cs };
}

export async function generateMetadata({ params }: PageProps<"/kopi/[slug]">) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) return { title: "Produk tidak ditemukan" };
  const img = r.p.imageIds[0] ? (await getMediaMap([r.p.imageIds[0]])).get(r.p.imageIds[0]) : undefined;
  return pageMeta({ title: r.p.name, description: `${r.p.lead} ${rupiah(r.p.price)}.`.slice(0, 300), path: `/kopi/${r.p.slug}`, image: img?.url });
}

export default async function ProductPage({ params }: PageProps<"/kopi/[slug]">) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) notFound();
  const { p, cs } = r;
  const [settings, all] = await Promise.all([getSettings(), listProducts(cs)]);
  const others = all.filter((x) => x.id !== p.id);
  const media = await getMediaMap([...p.imageIds, ...others.map((o) => o.imageIds[0])]);
  const images = p.imageIds.map((id, k) => {
    const m = media.get(id);
    return m ? { url: m.url, alt: m.alt || (k === 0 ? p.name : `${p.name}, foto ${k + 1}`), ai: m.aiGenerated } : null;
  }).filter((x): x is GalleryImage => !!x);

  return (
    <>
      <section className="band">
        <div className="wrap">
          <div className="crumb2"><Link href="/">Beranda</Link> / <Link href="/kopi">Kopi</Link> / {p.short}</div>
        </div>
        <div className="wrap pd">
          <ProductGallery images={images} name={p.name} />
          <div>
            <span className="roast" style={{ position: "static", display: "inline-block", rotate: "-3deg" }}>{p.badge}</span>
            <h1>{p.name}</h1>
            <div className="price">{rupiah(p.price)}</div>
            <p className="lead">{p.lead}</p>
            {p.notes.length > 0 && (
              <div className="notes">{p.notes.map((n) => <span key={n}>{n}</span>)}</div>
            )}
            {p.fit.length > 0 && (
              <>
                <h2 style={{ fontSize: 36, marginTop: 28 }}>Cocok untuk</h2>
                <div className="brew">{p.fit.map((f) => <div key={f}><b>{f}</b></div>)}</div>
              </>
            )}
            {p.specs.length > 0 && (
              <table className="spec">
                <tbody>
                  {p.specs.map((s) => (
                    <tr key={s.label}><th scope="row">{s.label}</th><td>{s.value}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="acts">
              {p.shopeeUrl && (
                <a className="btn" href={p.shopeeUrl} target="_blank" rel="noopener"><ShoppingBag aria-hidden="true" />Beli di Shopee</a>
              )}
              <a className="btn ghost" href={waLink(settings.site.whatsapp, `Halo Madya, mau tanya soal ${p.name}`)} target="_blank" rel="noopener">
                <MessageCircle aria-hidden="true" />Tanya via WA
              </a>
            </div>
            <p style={{ marginTop: 14, fontSize: 14, color: "var(--soft)" }}>Harga dari toko Shopee Madya Coffee House, bisa berubah.</p>
          </div>
        </div>
      </section>
      {others.length > 0 && (
        <section className="band" style={{ background: "var(--olive)" }}>
          <div className="wrap">
            <div className="head"><h2 style={{ color: "#fff4d6" }}>Kopi Madya lainnya</h2></div>
            <div className="prods">{others.map((o) => <ProductCard key={o.id} product={o} media={media} />)}</div>
          </div>
        </section>
      )}
    </>
  );
}
