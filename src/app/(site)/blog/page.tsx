import Link from "next/link";
import { Calendar } from "lucide-react";
import { getMediaMap, getSettings, listEvents, listPosts } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { PostCard } from "@/components/site/PostCard";
import { InstagramIcon } from "@/components/site/icons";
import { instagramUrl } from "@/components/site/format";
import { pageMeta } from "@/components/site/meta";
import { AiBadge } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: "Blog",
  description: "Cerita Kedai Madya, warganya, dan kopinya. Dirangkum dari seri video MekarHub, akun Madya, dan situs Remi Kampung Madya.",
  path: "/blog",
  image: "/media/seed/diskusi.webp",
});

export default async function BlogPage() {
  const cs = await getPreviewChangeset();
  const [settings, posts, events] = await Promise.all([getSettings(), listPosts(cs), listEvents(cs)]);
  const featured = posts.find((p) => p.featured) ?? posts[0];
  const rest = posts.filter((p) => p !== featured);
  const media = await getMediaMap([...posts.map((p) => p.coverId), "seed-diskusi"]);
  const diskusi = media.get("seed-diskusi");
  return (
    <>
      <section className="phead photo" style={diskusi ? { backgroundImage: `url('${diskusi.url}')` } : undefined}>
        <AiBadge ai={diskusi?.aiGenerated} />
        <div className="wrap">
          <div className="crumb"><Link href="/">Beranda</Link> / Blog</div>
          <h1>Blog Madya</h1>
          <p>Cerita kedai, warga, dan kopi. Dirangkum dari seri video MekarHub, akun Madya, dan situs Remi Kampung Madya.</p>
        </div>
      </section>
      <section className="band">
        <div className="wrap">
          {featured ? (
            <div className="posts">
              <PostCard post={featured} media={media} feature />
              {rest.map((p) => <PostCard key={p.id} post={p} media={media} />)}
            </div>
          ) : (
            <p>Belum ada tulisan. Sebentar lagi, ya.</p>
          )}
        </div>
      </section>
      <section className="band" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <div className="ribbon"><Calendar aria-hidden="true" /><h2>Agenda di Madya</h2><Calendar aria-hidden="true" /></div>
          <p style={{ textAlign: "center", color: "var(--soft)" }}>
            Acara yang pernah digelar, dari poster dan unggahan @{settings.site.instagram}. Jadwal terbaru selalu diumumkan di Instagram.
          </p>
          {events.length > 0 && (
            <ul className="agenda">
              {events.map((e) => (
                <li key={e.id}>
                  <b className="d">{e.dateLabel}</b>
                  <div>
                    <h3>{e.title}</h3>
                    {e.description && <p>{e.description}</p>}
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="endcta">
            <a className="btn" href={instagramUrl(settings.site.instagram)} target="_blank" rel="noopener">
              <InstagramIcon />Ikuti @{settings.site.instagram}
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
