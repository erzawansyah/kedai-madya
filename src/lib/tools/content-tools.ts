import "server-only";
import { z } from "zod";
import { and, eq, like, or, desc } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { CONTENT, ENTITY_KEYS, type EntityKey } from "@/lib/content/registry";
import { ensureOpenChangeset, getChangeset, getEffective, stageChange, removeChange, ContentError } from "@/lib/content/changesets";
import * as read from "@/lib/content/read";
import { saveMediaFromUrl } from "@/lib/media";

/**
 * Content tools shared by the dashboard assistant (Claude Agent SDK, in-process MCP server)
 * and the public MCP endpoint (/api/mcp). One definition, two adapters.
 *
 * Every write is STAGED into an open changeset; nothing goes live until an admin approves it
 * in /admin/perubahan. Settings and users are not reachable from here on purpose.
 */

export type ToolContext = {
  userId: string;
  userName: string;
  source: "agent" | "mcp";
  client: string; // "Asisten dashboard", "Gemini CLI", "Claude", "ChatGPT", ...
  baseUrl: string; // absolute site origin for links
  changesetId?: string | null; // pinned changeset (agent thread); otherwise reuse/open one per client
};

export type ToolResult = { text: string; data?: unknown; isError?: boolean };
type Shape = z.ZodRawShape;
export type ContentTool<S extends Shape = Shape> = {
  name: string;
  title: string;
  description: string;
  shape: S;
  readOnly: boolean;
  handler: (args: z.infer<z.ZodObject<S>>, ctx: ToolContext) => Promise<ToolResult>;
};
const def = <S extends Shape>(t: ContentTool<S>) => t as unknown as ContentTool;

const entityEnum = z.enum(ENTITY_KEYS as [EntityKey, ...EntityKey[]]);
const json = (v: unknown) => JSON.stringify(v, null, 2);
const ok = (text: string, data?: unknown): ToolResult => ({ text: data === undefined ? text : `${text}\n\n${json(data)}`, data });

async function changesetFor(ctx: ToolContext) {
  if (ctx.changesetId) return ctx.changesetId;
  ctx.changesetId = await ensureOpenChangeset({ source: ctx.source, client: ctx.client, userId: ctx.userId, title: `Perubahan dari ${ctx.client}` });
  return ctx.changesetId;
}
const reviewLink = (ctx: ToolContext, id: string) => `${ctx.baseUrl}/admin/perubahan/${id}`;

export const CONTENT_TOOLS: ContentTool[] = [
  def({
    name: "describe_content",
    title: "Lihat jenis konten dan kolomnya",
    description: "Daftar jenis konten yang bisa diubah (entity) beserta kolom, tipe, dan aturannya dalam JSON Schema. Panggil ini sebelum membuat atau mengubah konten.",
    shape: { entity: entityEnum.optional().describe("kosongkan untuk semua jenis") },
    readOnly: true,
    handler: async ({ entity }) => {
      const keys = entity ? [entity] : ENTITY_KEYS;
      const out = Object.fromEntries(keys.map((k) => [k, { label: CONTENT[k].label, schema: z.toJSONSchema(CONTENT[k].input, { io: "input" }) }]));
      return ok("Jenis konten Kedai Madya:", out);
    },
  }),
  def({
    name: "get_site_overview",
    title: "Ringkasan situs",
    description: "Info kedai (alamat, jam buka, WA) dan jumlah konten per jenis.",
    shape: {},
    readOnly: true,
    handler: async () => {
      const [st, menu, prods, posts, events, gal, books] = await Promise.all([read.getSettings(), read.getMenu(), read.listProducts(null, true), read.listPosts(null, true), read.listEvents(null, true), read.listGallery(), read.listBooks()]);
      return ok("Ringkasan situs:", { kedai: st.site, jam: st.hours, jumlah: { kategoriMenu: menu.length, itemMenu: menu.reduce((n, c) => n + c.items.length, 0), produk: prods.length, artikel: posts.length, agenda: events.length, galeri: gal.length, buku: books.length } });
    },
  }),
  def({
    name: "list_content",
    title: "Daftar konten",
    description: "Ambil daftar konten satu jenis (versi tayang). Untuk buku gunakan search_books. Hasil memuat id yang dipakai untuk update/delete.",
    shape: { entity: entityEnum, limit: z.number().int().min(1).max(200).default(100) },
    readOnly: true,
    handler: async ({ entity, limit }) => {
      const rows = await listFor(entity);
      return ok(`${CONTENT[entity].label}: ${rows.length} data`, rows.slice(0, limit));
    },
  }),
  def({
    name: "get_content",
    title: "Detail satu konten",
    description: "Ambil satu konten berdasarkan id, termasuk perubahan yang sedang menunggu persetujuan di changeset kamu.",
    shape: { entity: entityEnum, id: z.string().min(1) },
    readOnly: true,
    handler: async ({ entity, id }, ctx) => {
      let cs = ctx.changesetId ?? null;
      if (!cs) {
        const open = await db.select({ id: s.changesets.id }).from(s.changesets)
          .where(and(eq(s.changesets.status, "open"), eq(s.changesets.source, ctx.source), eq(s.changesets.createdBy, ctx.userId), eq(s.changesets.client, ctx.client)))
          .orderBy(desc(s.changesets.createdAt)).limit(1);
        cs = open[0]?.id ?? null;
      }
      const row = await getEffective(entity, id, cs);
      if (!row) return { text: `${CONTENT[entity].label} ${id} tidak ditemukan`, isError: true };
      return ok(`${CONTENT[entity].label} ${id}:`, row);
    },
  }),
  def({
    name: "search_books",
    title: "Cari buku di rak",
    description: "Cari buku berdasarkan judul, penulis, atau ISBN.",
    shape: { query: z.string().min(1).max(100), limit: z.number().int().min(1).max(50).default(20) },
    readOnly: true,
    handler: async ({ query, limit }) => {
      const q = `%${query}%`;
      const rows = await db.select().from(s.books).where(or(like(s.books.title, q), like(s.books.authors, q), like(s.books.isbn, q))).limit(limit);
      return ok(`${rows.length} buku cocok dengan "${query}"`, rows.map((b) => ({ id: b.id, title: b.title, authors: b.authors, year: b.year, genres: b.genres, onShelf: b.onShelf })));
    },
  }),
  def({
    name: "list_media",
    title: "Daftar gambar",
    description: "Daftar gambar di pustaka media (id, alt, url). Pakai id-nya untuk coverId/imageIds/mediaId.",
    shape: { search: z.string().max(80).optional(), limit: z.number().int().min(1).max(100).default(40) },
    readOnly: true,
    handler: async ({ search, limit }, ctx) => {
      const q = db.select().from(s.media);
      const rows = search ? await q.where(like(s.media.alt, `%${search}%`)).orderBy(desc(s.media.createdAt)).limit(limit) : await q.orderBy(desc(s.media.createdAt)).limit(limit);
      return ok(`${rows.length} gambar`, rows.map((m) => ({ id: m.id, alt: m.alt, url: ctx.baseUrl + read.mediaUrl(m.path), aiGenerated: m.aiGenerated })));
    },
  }),
  def({
    name: "add_image_from_url",
    title: "Tambah gambar dari URL",
    description: "Unduh gambar dari URL https publik ke pustaka media dan kembalikan id-nya. Tandai aiGenerated=true untuk gambar buatan AI (akan diberi label 'Ilustrasi AI' di situs). Hanya gunakan gambar yang boleh dipakai kedai.",
    shape: { url: z.string().url(), alt: z.string().min(1).max(300).describe("deskripsi gambar dalam bahasa Indonesia"), aiGenerated: z.boolean().default(false), credit: z.string().max(200).optional() },
    readOnly: false,
    handler: async ({ url, alt, aiGenerated, credit }, ctx) => {
      const m = await saveMediaFromUrl(url, { alt, aiGenerated, credit: credit ?? null });
      return ok("Gambar tersimpan di pustaka media.", { id: m.id, url: ctx.baseUrl + read.mediaUrl(m.path) });
    },
  }),
  def({
    name: "create_content",
    title: "Buat konten (draf)",
    description: "Buat konten baru sebagai DRAF di changeset yang menunggu persetujuan admin. Isi `data` sesuai skema dari describe_content.",
    shape: { entity: entityEnum, data: z.record(z.string(), z.unknown()) },
    readOnly: false,
    handler: async ({ entity, data }, ctx) => {
      const cs = await changesetFor(ctx);
      const r = await stageChange(cs, entity, "create", data);
      return ok(`Draf ${CONTENT[entity].label} dibuat (id ${r.entityId}). Menunggu persetujuan: ${reviewLink(ctx, cs)}`, { changesetId: cs, ...r });
    },
  }),
  def({
    name: "update_content",
    title: "Ubah konten (draf)",
    description: "Ubah sebagian kolom satu konten sebagai DRAF. Kirim hanya kolom yang berubah.",
    shape: { entity: entityEnum, id: z.string().min(1), data: z.record(z.string(), z.unknown()) },
    readOnly: false,
    handler: async ({ entity, id, data }, ctx) => {
      const cs = await changesetFor(ctx);
      const r = await stageChange(cs, entity, "update", data, id);
      return ok(`Draf perubahan ${CONTENT[entity].label} ${id} disimpan. Menunggu persetujuan: ${reviewLink(ctx, cs)}`, { changesetId: cs, ...r });
    },
  }),
  def({
    name: "delete_content",
    title: "Hapus konten (draf)",
    description: "Usulkan penghapusan satu konten. Baru terhapus setelah admin menyetujui.",
    shape: { entity: entityEnum, id: z.string().min(1) },
    readOnly: false,
    handler: async ({ entity, id }, ctx) => {
      const cs = await changesetFor(ctx);
      const r = await stageChange(cs, entity, "delete", {}, id);
      return ok(`Usulan hapus ${CONTENT[entity].label} ${id} disimpan. Menunggu persetujuan: ${reviewLink(ctx, cs)}`, { changesetId: cs, ...r });
    },
  }),
  def({
    name: "review_pending_changes",
    title: "Lihat draf yang menunggu",
    description: "Tampilkan isi changeset yang sedang kamu kerjakan (semua draf yang belum disetujui).",
    shape: {},
    readOnly: true,
    handler: async (_a, ctx) => {
      let cs = ctx.changesetId ?? null;
      if (!cs) {
        const open = await db.select({ id: s.changesets.id }).from(s.changesets)
          .where(and(eq(s.changesets.status, "open"), eq(s.changesets.source, ctx.source), eq(s.changesets.createdBy, ctx.userId), eq(s.changesets.client, ctx.client)))
          .orderBy(desc(s.changesets.createdAt)).limit(1);
        if (!open[0]) return ok("Belum ada draf yang menunggu persetujuan.");
        cs = ctx.changesetId = open[0].id;
      }
      const d = await getChangeset(cs);
      return ok(`Changeset ${cs} (${d?.changes.length ?? 0} perubahan). Tinjau & setujui: ${reviewLink(ctx, cs)}`, d?.changes.map((c) => ({ changeId: c.id, op: c.op, entity: c.entity, id: c.entityId, data: c.data })));
    },
  }),
  def({
    name: "undo_pending_change",
    title: "Batalkan satu draf",
    description: "Hapus satu perubahan dari changeset yang belum disetujui (pakai changeId dari review_pending_changes).",
    shape: { changeId: z.string().min(1) },
    readOnly: false,
    handler: async ({ changeId }, ctx) => {
      const c = (await db.select({ cs: s.changes.changesetId }).from(s.changes).where(eq(s.changes.id, changeId)).limit(1))[0];
      if (!c) return { text: "Draf tidak ditemukan", isError: true };
      const own = (await db.select({ by: s.changesets.createdBy, client: s.changesets.client }).from(s.changesets).where(eq(s.changesets.id, c.cs)).limit(1))[0];
      if ((ctx.changesetId && c.cs !== ctx.changesetId) || own?.by !== ctx.userId) return { text: "Draf itu bukan milik sesi ini", isError: true };
      await removeChange(changeId);
      return ok("Draf dibatalkan.");
    },
  }),
  def({
    name: "submit_for_review",
    title: "Kirim untuk disetujui",
    description: "Beri judul dan ringkasan pada changeset lalu serahkan ke admin. Panggil setelah selesai membuat draf.",
    shape: { title: z.string().min(3).max(160), summary: z.string().max(1000).default("") },
    readOnly: false,
    handler: async ({ title, summary }, ctx) => {
      const cs = await changesetFor(ctx);
      await db.update(s.changesets).set({ title, summary }).where(eq(s.changesets.id, cs));
      return ok(`Changeset siap ditinjau. Admin bisa melihat pratinjau dan menyetujuinya di ${reviewLink(ctx, cs)}`, { changesetId: cs });
    },
  }),
];

async function listFor(entity: EntityKey): Promise<unknown[]> {
  switch (entity) {
    case "menuCategory": return (await read.getMenu()).map(({ items, ...c }) => ({ ...c, itemCount: items.length }));
    case "menuItem": return (await read.getMenu()).flatMap((c) => c.items.map((i) => ({ ...i, category: c.name })));
    case "product": return read.listProducts(null, true);
    case "post": return (await read.listPosts(null, true)).map(({ body, ...p }) => ({ ...p, bodyLength: body.length }));
    case "event": return read.listEvents(null, true);
    case "galleryItem": return read.listGallery();
    case "review": return read.listReviews();
    case "book": return (await read.listBooks()).map((b) => ({ id: b.id, title: b.title, authors: b.authors, year: b.year }));
  }
}

/** Run a tool by name with validation and uniform error text. */
export async function runContentTool(name: string, rawArgs: unknown, ctx: ToolContext): Promise<ToolResult> {
  const t = CONTENT_TOOLS.find((x) => x.name === name);
  if (!t) return { text: `Tool tidak dikenal: ${name}`, isError: true };
  const parsed = z.object(t.shape).safeParse(rawArgs ?? {});
  if (!parsed.success) return { text: `Argumen tidak valid: ${parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`, isError: true };
  try {
    return await t.handler(parsed.data as never, ctx);
  } catch (e) {
    return { text: e instanceof ContentError ? e.message : `Gagal: ${(e as Error).message}`, isError: true };
  }
}
