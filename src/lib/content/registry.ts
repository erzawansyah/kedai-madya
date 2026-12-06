import { z } from "zod";
import * as s from "@/db/schema";

/**
 * The content registry: one entry per editable entity. Used by
 *  - the changeset engine (create/update/delete as drafts, preview overlay, apply on approve),
 *  - the shared content tools (dashboard agent + MCP),
 *  - admin forms (validation).
 * `input` validates a full record for create; updates use `input.partial()`.
 * Field names are the Drizzle (camelCase) names.
 */

const str = (max = 400) => z.string().trim().max(max);
const opt = (max = 400) => z.string().trim().max(max).nullable().optional();
const list = z.array(z.string().trim().min(1).max(200)).max(50);

export const CONTENT = {
  menuCategory: {
    table: s.menuCategories,
    label: "Kategori menu",
    input: z.object({
      name: str(60).min(1),
      description: str(160).default(""),
      sort: z.number().int().default(0),
    }),
  },
  menuItem: {
    table: s.menuItems,
    label: "Item menu",
    input: z.object({
      categoryId: z.string().min(1).describe("id kategori menu"),
      name: str(80).min(1),
      price: z.number().int().min(0).max(10_000_000).describe("harga dalam rupiah, tanpa titik"),
      tag: opt(40).describe("label kecil, mis. 'Favorit di Madya'"),
      description: opt(240),
      available: z.boolean().default(true),
      sort: z.number().int().default(0),
    }),
  },
  product: {
    table: s.products,
    label: "Produk kopi",
    input: z.object({
      slug: z.string().regex(/^[a-z0-9-]+$/).max(60),
      name: str(100).min(1),
      short: str(40).min(1),
      weight: str(30).min(1),
      roast: str(40).min(1),
      badge: str(20).min(1),
      price: z.number().int().min(0),
      shopeeUrl: z.string().url().nullable().optional(),
      lead: str(600).min(1),
      notes: list.default([]),
      fit: list.default([]),
      specs: z.array(z.object({ label: str(60), value: str(200) })).max(30).default([]),
      imageIds: z.array(z.string()).max(12).default([]),
      published: z.boolean().default(true),
      sort: z.number().int().default(0),
    }),
  },
  post: {
    table: s.posts,
    label: "Artikel blog",
    input: z.object({
      slug: z.string().regex(/^[a-z0-9-]+$/).max(80),
      title: str(140).min(1),
      excerpt: str(300).min(1),
      body: z.string().max(40_000).min(1).describe("isi artikel dalam Markdown"),
      dateLabel: str(40).min(1).describe("tanggal seperti ditampilkan, mis. '21 September 2026'"),
      publishedAt: z.coerce.date().nullable().optional(),
      coverId: z.string().nullable().optional(),
      headerPhotoId: z.string().nullable().optional(),
      source: opt(400).describe("sumber fakta artikel; wajib diisi bila ada"),
      published: z.boolean().default(true),
      featured: z.boolean().default(false),
    }),
  },
  event: {
    table: s.events,
    label: "Agenda",
    input: z.object({
      dateLabel: str(60).min(1),
      startsAt: z.coerce.date().nullable().optional(),
      title: str(160).min(1),
      description: str(600).default(""),
      posterId: z.string().nullable().optional(),
      published: z.boolean().default(true),
    }),
  },
  galleryItem: {
    table: s.galleryItems,
    label: "Foto galeri",
    input: z.object({
      mediaId: z.string().min(1),
      caption: str(200).min(1),
      sort: z.number().int().default(0),
    }),
  },
  review: {
    table: s.reviews,
    label: "Ulasan",
    input: z.object({
      author: str(80).min(1),
      rating: z.number().int().min(1).max(5),
      text: str(1200).min(1),
      dateLabel: str(40).default(""),
      source: str(40).default("Ulasan Google"),
      sort: z.number().int().default(0),
    }),
  },
  book: {
    table: s.books,
    label: "Buku",
    input: z.object({
      title: str(200).min(1),
      authors: list.default([]),
      translators: list.default([]),
      publisher: opt(120),
      year: z.number().int().min(1000).max(2100).nullable().optional(),
      language: opt(40),
      pages: z.number().int().min(1).max(20000).nullable().optional(),
      genres: list.default([]),
      categories: list.default([]),
      synopsis: opt(3000),
      isbn: opt(20),
      coverId: z.string().nullable().optional(),
      spineColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
      meta: z.array(z.object({ key: str(40), label: str(60), value: str(400) })).max(30).default([]),
      onShelf: z.boolean().default(true),
    }),
  },
} as const;

export type EntityKey = keyof typeof CONTENT;
export const ENTITY_KEYS = Object.keys(CONTENT) as EntityKey[];
export const isEntity = (k: string): k is EntityKey => k in CONTENT;

/** Settings keys and their shapes (stored in the `settings` table as JSON). */
export const SETTINGS = {
  site: z.object({
    name: str(80).default("Kedai Madya"),
    tagline: str(200),
    description: str(400),
    address: str(200),
    district: str(120),
    mapsUrl: z.string().url(),
    routeUrl: z.string().url(),
    lat: z.number(),
    lng: z.number(),
    instagram: str(60),
    whatsapp: z.string().regex(/^\d{8,15}$/).describe("nomor WA format internasional tanpa +, mis. 6285124324436"),
    studioCredit: str(120).default("Ngorbit Digital Partner"),
  }),
  hours: z.object({
    open: z.string().regex(/^\d{2}:\d{2}$/),
    close: z.string().regex(/^\d{2}:\d{2}$/),
    days: str(60).default("Tiap hari"),
    closedDays: z.array(z.number().int().min(0).max(6)).max(7).default([]).describe("hari tutup rutin: 0=Minggu ... 6=Sabtu"),
    timezone: str(40).default("Asia/Jakarta"),
    note: opt(200),
  }),
  rating: z.object({ score: z.number().min(0).max(5), count: z.number().int().min(0), source: str(40).default("Google") }),
  links: z.object({ katalogLama: z.string().url().nullable().optional(), remi: z.string().url().nullable().optional(), shopee: z.string().url().nullable().optional() }),
} as const;
export type SettingKey = keyof typeof SETTINGS;
export type Settings = { [K in SettingKey]: z.infer<(typeof SETTINGS)[K]> };
