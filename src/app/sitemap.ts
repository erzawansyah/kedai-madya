import type { MetadataRoute } from "next";
import { listBooks, listPosts, listProducts } from "@/lib/content/read";
import { siteUrl } from "@/components/site/format";

export const dynamic = "force-dynamic";

/** Live content only (no preview overlay). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [posts, products, books] = await Promise.all([listPosts(), listProducts(), listBooks()]);
  const pages: MetadataRoute.Sitemap = [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/menu`, changeFrequency: "weekly", priority: 0.9 },
    { url: `${base}/kopi`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/kunjungi`, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/rak-buku`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/galeri`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${base}/jelajah`, changeFrequency: "yearly", priority: 0.5 },
  ];
  return [
    ...pages,
    ...products.map((p) => ({ url: `${base}/kopi/${p.slug}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...posts.map((p) => ({
      url: `${base}/blog/${p.slug}`,
      ...(p.publishedAt ? { lastModified: new Date(p.publishedAt) } : {}),
      changeFrequency: "yearly" as const,
      priority: 0.6,
    })),
    ...books.map((b) => ({ url: `${base}/rak-buku/${encodeURIComponent(b.id)}`, changeFrequency: "yearly" as const, priority: 0.3 })),
  ];
}
