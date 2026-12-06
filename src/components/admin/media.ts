import "server-only";
import { eq, like, or } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getMediaMap, mediaUrl } from "@/lib/content/read";
import type { MediaItem } from "./types";

/** Media items for the given ids, in the same order (unknown ids are skipped). */
export async function mediaItems(ids: (string | null | undefined)[]): Promise<MediaItem[]> {
  const map = await getMediaMap(ids);
  return ids.filter((x): x is string => !!x).map((id) => map.get(id)).filter((m): m is NonNullable<typeof m> => !!m)
    .map((m) => ({ id: m.id, url: m.url, alt: m.alt, aiGenerated: m.aiGenerated, width: m.width, height: m.height }));
}

export const toItem = (m: typeof s.media.$inferSelect): MediaItem => ({ id: m.id, url: mediaUrl(m.path), alt: m.alt, aiGenerated: m.aiGenerated, width: m.width, height: m.height });

export type MediaRef = { label: string; href: string };

/** Where a media item is used in live content (and in open drafts). Empty = safe to delete. */
export async function mediaRefs(id: string): Promise<MediaRef[]> {
  const out: MediaRef[] = [];
  const prods = await db.select({ id: s.products.id, name: s.products.name, imageIds: s.products.imageIds }).from(s.products);
  for (const p of prods) if (p.imageIds.includes(id)) out.push({ label: `Produk: ${p.name}`, href: `/admin/produk/${p.id}` });
  const posts = await db.select({ id: s.posts.id, title: s.posts.title }).from(s.posts).where(or(eq(s.posts.coverId, id), eq(s.posts.headerPhotoId, id)));
  for (const p of posts) out.push({ label: `Artikel: ${p.title}`, href: `/admin/blog/${p.id}` });
  const books = await db.select({ id: s.books.id, title: s.books.title }).from(s.books).where(eq(s.books.coverId, id));
  for (const b of books) out.push({ label: `Buku: ${b.title}`, href: `/admin/buku/${b.id}` });
  const gal = await db.select({ id: s.galleryItems.id, caption: s.galleryItems.caption }).from(s.galleryItems).where(eq(s.galleryItems.mediaId, id));
  for (const g of gal) out.push({ label: `Galeri: ${g.caption}`, href: `/admin/galeri#g-${g.id}` });
  const evs = await db.select({ id: s.events.id, title: s.events.title }).from(s.events).where(eq(s.events.posterId, id));
  for (const e of evs) out.push({ label: `Agenda: ${e.title}`, href: `/admin/agenda/${e.id}` });
  const drafts = await db.select({ cs: s.changes.changesetId, status: s.changesets.status }).from(s.changes)
    .innerJoin(s.changesets, eq(s.changesets.id, s.changes.changesetId))
    .where(like(s.changes.data, `%${id.replace(/[%_]/g, "")}%`));
  for (const d of new Set(drafts.filter((x) => x.status === "open").map((x) => x.cs))) out.push({ label: "Draf perubahan yang belum disetujui", href: `/admin/perubahan/${d}` });
  return out;
}
