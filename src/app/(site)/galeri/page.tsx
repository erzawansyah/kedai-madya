import Link from "next/link";
import { getMediaMap, listGallery } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { GalleryLightbox, type GalleryPhoto } from "@/components/site/GalleryLightbox";
import { pageMeta } from "@/components/site/meta";
import { AiBadge } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: "Galeri",
  description: "Foto Kedai Madya dari pengunjung, akun Madya, dan pemiliknya: pagi di halaman, siang di kasir, malam waktu diskusi.",
  path: "/galeri",
  image: "/media/seed/teras.webp",
});

export default async function GaleriPage() {
  const cs = await getPreviewChangeset();
  const items = await listGallery(cs);
  const media = await getMediaMap([...items.map((g) => g.mediaId), "seed-teras"]);
  const photos: GalleryPhoto[] = items.flatMap((g) => {
    const m = media.get(g.mediaId);
    return m ? [{ id: g.id, url: m.url, alt: g.caption, width: m.width, height: m.height, ai: m.aiGenerated }] : [];
  });
  const teras = media.get("seed-teras");
  return (
    <>
      <section className="phead photo" style={teras ? { backgroundImage: `url('${teras.url}')` } : undefined}>
        <AiBadge ai={teras?.aiGenerated} />
        <div className="wrap">
          <div className="crumb"><Link href="/">Beranda</Link> / Galeri</div>
          <h1>Galeri</h1>
          <p>Foto dari pengunjung, akun Madya, dan pemiliknya: pagi di halaman, siang di kasir, malam waktu diskusi.</p>
        </div>
      </section>
      <section className="band">
        <div className="wrap">
          {photos.length ? <GalleryLightbox photos={photos} /> : <p>Belum ada foto di galeri.</p>}
        </div>
      </section>
    </>
  );
}
