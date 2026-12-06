import Link from "next/link";
import { notFound } from "next/navigation";
import { getMediaMap, getPost, listPosts } from "@/lib/content/read";
import { getPreviewChangeset } from "@/lib/preview";
import { renderMarkdown } from "@/lib/markdown";
import { AI_NOTE, Cover } from "@/components/site/Cover";
import { PostCard } from "@/components/site/PostCard";
import { pageMeta } from "@/components/site/meta";
import { AiBadge } from "@/components/site/AiBadge";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const cs = await getPreviewChangeset();
  const post = await getPost(slug, cs);
  if (!post || (!post.published && !cs)) return null;
  return { post, cs };
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) return { title: "Tulisan tidak ditemukan" };
  const { post } = r;
  // Prefer the real header photo for link previews; fall back to the cover.
  const id = post.headerPhotoId ?? post.coverId;
  const img = id ? (await getMediaMap([id])).get(id) : undefined;
  return pageMeta({ title: post.title, description: post.excerpt, path: `/blog/${post.slug}`, image: img?.url, type: "article" });
}

export default async function PostPage({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const r = await load(slug);
  if (!r) notFound();
  const { post, cs } = r;
  const others = (await listPosts(cs)).filter((p) => p.id !== post.id).slice(0, 3);
  const media = await getMediaMap([post.coverId, post.headerPhotoId, ...others.map((o) => o.coverId)]);
  const header = post.headerPhotoId ? media.get(post.headerPhotoId) : undefined;
  const cover = post.coverId ? media.get(post.coverId) : undefined;
  const html = renderMarkdown(post.body);

  return (
    <>
      <section className={header ? "phead photo" : "phead"} style={header ? { backgroundImage: `url('${header.url}')` } : undefined}>
        <AiBadge ai={header?.aiGenerated} />
        <div className="wrap">
          <div className="crumb"><Link href="/">Beranda</Link> / <Link href="/blog">Blog</Link> / {post.dateLabel}</div>
          <h1>{post.title}</h1>
          <p>{post.excerpt}</p>
        </div>
      </section>
      <section className="band">
        <article className="article">
          {cover && cover.id !== header?.id && (
            <figure className="artcov">
              <Cover media={cover} lazy={false} />
              {cover.aiGenerated ? <figcaption>{AI_NOTE}</figcaption> : cover.credit ? <figcaption>Foto: {cover.credit}</figcaption> : null}
            </figure>
          )}
          <div className="article-body" dangerouslySetInnerHTML={{ __html: html }} />
          {post.source && <p className="src">Sumber: {post.source}</p>}
        </article>
      </section>
      {others.length > 0 && (
        <section className="band" style={{ paddingTop: 0 }}>
          <div className="wrap">
            <div className="head"><h2>Tulisan lain</h2></div>
            <div className="posts">{others.map((p) => <PostCard key={p.id} post={p} media={media} />)}</div>
          </div>
        </section>
      )}
    </>
  );
}
