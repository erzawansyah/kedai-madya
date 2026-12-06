import "server-only";
import { asc, desc, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { overlayRows } from "./changesets";
import { SETTINGS, type Settings, type SettingKey } from "./registry";
import { DEFAULT_SETTINGS } from "./defaults";

/* Read API for public pages, the agent and MCP. Every function takes an optional `cs`
 * (changeset id): when set, that changeset's unapproved changes are overlaid (preview). */

type Cs = string | null | undefined;

export async function getSettings(): Promise<Settings> {
  // Resilient: during `next build` (prerendering /_not-found) the DB may have no tables yet.
  const rows = await db.select().from(s.settings).catch(() => [] as { key: string; value: unknown }[]);
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const r of rows) {
    if (r.key in SETTINGS) {
      const parsed = SETTINGS[r.key as SettingKey].safeParse({ ...(DEFAULT_SETTINGS as Record<string, object>)[r.key], ...(r.value as object) });
      if (parsed.success) out[r.key] = parsed.data;
    }
  }
  return out as Settings;
}

export const mediaUrl = (path: string) => `/media/${path.split("/").map(encodeURIComponent).join("/")}`;

export type MediaInfo = { id: string; url: string; alt: string; width: number | null; height: number | null; aiGenerated: boolean; credit: string | null };
export async function getMediaMap(ids: (string | null | undefined)[]): Promise<Map<string, MediaInfo>> {
  const want = [...new Set(ids.filter((x): x is string => !!x))];
  if (!want.length) return new Map();
  const rows = await db.select().from(s.media).where(inArray(s.media.id, want));
  return new Map(rows.map((m) => [m.id, { id: m.id, url: mediaUrl(m.path), alt: m.alt, width: m.width, height: m.height, aiGenerated: m.aiGenerated, credit: m.credit }]));
}

export async function getMenu(cs?: Cs) {
  const cats = await overlayRows("menuCategory", await db.select().from(s.menuCategories), cs);
  const items = await overlayRows("menuItem", await db.select().from(s.menuItems), cs);
  return cats
    .sort((a, b) => a.sort - b.sort)
    .map((c) => ({ ...c, items: items.filter((i) => i.categoryId === c.id).sort((a, b) => a.sort - b.sort) }));
}

export async function listProducts(cs?: Cs, includeHidden = false) {
  const rows = await overlayRows("product", await db.select().from(s.products), cs);
  return rows.filter((p) => includeHidden || p.published).sort((a, b) => a.sort - b.sort);
}
export async function getProduct(slug: string, cs?: Cs) {
  return (await listProducts(cs, true)).find((p) => p.slug === slug) ?? null;
}

export async function listPosts(cs?: Cs, includeHidden = false) {
  const rows = await overlayRows("post", await db.select().from(s.posts).orderBy(desc(s.posts.publishedAt)), cs);
  return rows
    .filter((p) => includeHidden || p.published)
    .sort((a, b) => (b.publishedAt ? +new Date(b.publishedAt) : 0) - (a.publishedAt ? +new Date(a.publishedAt) : 0));
}
export async function getPost(slug: string, cs?: Cs) {
  return (await listPosts(cs, true)).find((p) => p.slug === slug) ?? null;
}

export async function listEvents(cs?: Cs, includeHidden = false) {
  const rows = await overlayRows("event", await db.select().from(s.events), cs);
  return rows
    .filter((e) => includeHidden || e.published)
    .sort((a, b) => (b.startsAt ? +new Date(b.startsAt) : 0) - (a.startsAt ? +new Date(a.startsAt) : 0));
}

export async function listGallery(cs?: Cs) {
  const rows = await overlayRows("galleryItem", await db.select().from(s.galleryItems).orderBy(asc(s.galleryItems.sort)), cs);
  return rows.sort((a, b) => a.sort - b.sort);
}

export async function listReviews(cs?: Cs) {
  const rows = await overlayRows("review", await db.select().from(s.reviews), cs);
  return rows.sort((a, b) => a.sort - b.sort);
}

export async function listBooks(cs?: Cs) {
  const rows = await overlayRows("book", await db.select().from(s.books).orderBy(asc(s.books.title)), cs);
  return rows.sort((a, b) => a.title.localeCompare(b.title, "id"));
}

export type MenuData = Awaited<ReturnType<typeof getMenu>>;
export type Product = Awaited<ReturnType<typeof listProducts>>[number];
export type Post = Awaited<ReturnType<typeof listPosts>>[number];
export type Event = Awaited<ReturnType<typeof listEvents>>[number];
export type GalleryItem = Awaited<ReturnType<typeof listGallery>>[number];
export type Review = Awaited<ReturnType<typeof listReviews>>[number];
export type Book = Awaited<ReturnType<typeof listBooks>>[number];
