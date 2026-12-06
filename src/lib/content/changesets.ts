import "server-only";
import { createHash } from "node:crypto";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { CONTENT, isEntity, type EntityKey } from "./registry";

/* Changeset engine. Agent / MCP / "draft" admin edits are staged as `changes` inside an open
 * changeset; nothing touches live tables until an admin approves. Direct admin form saves use
 * writeLive(), which validates and records a revision. */

type Row = Record<string, unknown> & { id: string };
const uid = () => crypto.randomUUID();

function tableOf(entity: EntityKey) {
  // every content table has an `id` text primary key
  return CONTENT[entity].table as unknown as typeof s.menuItems;
}

export async function getLive(entity: EntityKey, id: string): Promise<Row | null> {
  const t = tableOf(entity);
  const r = await db.select().from(t).where(eq(t.id, id)).limit(1);
  return (r[0] as Row | undefined) ?? null;
}

export class ContentError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

function validate(entity: EntityKey, op: "create" | "update", data: unknown) {
  const sch = CONTENT[entity].input;
  const res = op === "create" ? sch.safeParse(data) : sch.partial().safeParse(data);
  if (!res.success) {
    const msg = res.error.issues.map((i) => `${i.path.join(".") || "(data)"}: ${i.message}`).join("; ");
    throw new ContentError(`Data ${CONTENT[entity].label} tidak valid: ${msg}`);
  }
  const out = res.data as Record<string, unknown>;
  if (op === "update") {
    // zod v4 still applies .default() values inside .partial(): keep only keys the caller sent,
    // otherwise an update of `price` would silently reset `sort`, `available`, etc.
    const sent = new Set(Object.keys((data ?? {}) as object));
    for (const k of Object.keys(out)) if (!sent.has(k)) delete out[k];
  }
  return out;
}

// ---------------- changesets ----------------
export async function openChangeset(opts: { title: string; summary?: string; source: "agent" | "mcp" | "admin"; client?: string | null; userId?: string | null }) {
  const id = uid();
  await db.insert(s.changesets).values({ id, title: opts.title.slice(0, 160), summary: opts.summary ?? "", source: opts.source, client: opts.client ?? null, createdBy: opts.userId ?? null });
  return id;
}

/** Reuse the caller's latest open changeset from the same source/client, or open a new one. */
export async function ensureOpenChangeset(opts: { source: "agent" | "mcp" | "admin"; client?: string | null; userId?: string | null; title?: string }) {
  const conds = [eq(s.changesets.status, "open"), eq(s.changesets.source, opts.source)];
  if (opts.userId) conds.push(eq(s.changesets.createdBy, opts.userId));
  if (opts.client) conds.push(eq(s.changesets.client, opts.client));
  const r = await db.select().from(s.changesets).where(and(...conds)).orderBy(desc(s.changesets.createdAt)).limit(1);
  if (r[0]) return r[0].id;
  return openChangeset({ title: opts.title ?? `Perubahan dari ${opts.client ?? opts.source}`, source: opts.source, client: opts.client, userId: opts.userId });
}

async function assertOpen(changesetId: string) {
  const r = await db.select().from(s.changesets).where(eq(s.changesets.id, changesetId)).limit(1);
  if (!r[0]) throw new ContentError("Changeset tidak ditemukan", 404);
  if (r[0].status !== "open") throw new ContentError("Changeset ini sudah diputuskan; buat perubahan baru", 409);
  return r[0];
}

/** Effective row of an entity inside a changeset (live row with that changeset's changes applied). */
export async function getEffective(entity: EntityKey, id: string, changesetId?: string | null): Promise<Row | null> {
  let row = await getLive(entity, id);
  if (!changesetId) return row;
  const ch = await db.select().from(s.changes).where(and(eq(s.changes.changesetId, changesetId), eq(s.changes.entity, entity), eq(s.changes.entityId, id))).orderBy(asc(s.changes.createdAt));
  for (const c of ch) row = applyOne(row, c.op, id, c.data);
  return row;
}

function applyOne(row: Row | null, op: string, id: string, data: Record<string, unknown>): Row | null {
  if (op === "delete") return null;
  if (op === "create") return { ...(data as object), id } as Row;
  if (!row) return null;
  return { ...row, ...data, id } as Row;
}

export async function stageChange(changesetId: string, entity: string, op: "create" | "update" | "delete", data: unknown = {}, entityId?: string) {
  if (!isEntity(entity)) throw new ContentError(`Jenis konten tidak dikenal: ${entity}`);
  await assertOpen(changesetId);
  let id = entityId ?? "";
  let clean: Record<string, unknown> = {};
  if (op === "create") {
    clean = validate(entity, "create", data);
    id = entityId ?? uid();
    if (await getEffective(entity, id, changesetId)) throw new ContentError("id sudah dipakai");
  } else {
    if (!id) throw new ContentError("id wajib diisi untuk ubah/hapus");
    const cur = await getEffective(entity, id, changesetId);
    if (!cur) throw new ContentError(`${CONTENT[entity].label} dengan id ${id} tidak ditemukan`, 404);
    if (op === "update") {
      clean = validate(entity, "update", data);
      if (!Object.keys(clean).length) throw new ContentError("Tidak ada kolom yang diubah");
    }
  }
  if (op !== "delete") {
    const after = op === "create" ? ({ ...clean, id } as Row) : ({ ...((await getEffective(entity, id, changesetId)) ?? {}), ...clean, id } as Row);
    await checkReferences(entity, after, changesetId);
  }
  const changeId = uid();
  await db.insert(s.changes).values({ id: changeId, changesetId, entity, entityId: id, op, data: clean });
  return { changeId, entityId: id };
}

/** Catch problems at staging time (with a clear message) instead of failing the whole approval later. */
async function checkReferences(entity: EntityKey, row: Row, changesetId: string) {
  const mediaIds: string[] = [];
  const add = (v: unknown) => { if (typeof v === "string" && v) mediaIds.push(v); };
  if (entity === "menuItem") {
    if (!(await getEffective("menuCategory", String(row.categoryId), changesetId))) throw new ContentError(`Kategori menu ${row.categoryId} tidak ditemukan`);
  }
  if (entity === "product") (row.imageIds as string[] | undefined)?.forEach(add);
  if (entity === "post") { add(row.coverId); add(row.headerPhotoId); }
  if (entity === "event") add(row.posterId);
  if (entity === "book") add(row.coverId);
  if (entity === "galleryItem") add(row.mediaId);
  if (mediaIds.length) {
    const found = await db.select({ id: s.media.id }).from(s.media).where(inArray(s.media.id, [...new Set(mediaIds)]));
    const missing = [...new Set(mediaIds)].filter((m) => !found.some((f) => f.id === m));
    if (missing.length) throw new ContentError(`Gambar tidak ditemukan di pustaka media: ${missing.join(", ")}`);
  }
  if ((entity === "product" || entity === "post") && typeof row.slug === "string") {
    const all = await overlayRows(entity, (await db.select().from(tableOf(entity))) as Row[], changesetId);
    if (all.some((r) => r.id !== row.id && r.slug === row.slug)) throw new ContentError(`Slug "${row.slug}" sudah dipakai ${CONTENT[entity].label} lain`);
  }
}

/** Fingerprint of the change list an admin reviewed; approval must present the same fingerprint. */
export function changesetSnapshot(changeIds: string[]) {
  return createHash("sha256").update([...changeIds].sort().join(",")).digest("hex").slice(0, 32);
}

export async function removeChange(changeId: string) {
  const r = await db.select().from(s.changes).where(eq(s.changes.id, changeId)).limit(1);
  if (!r[0]) return;
  await assertOpen(r[0].changesetId);
  await db.delete(s.changes).where(eq(s.changes.id, changeId));
}

export async function listChangesets(status?: "open" | "approved" | "discarded", limit = 50) {
  const q = db.select().from(s.changesets);
  const rows = status ? await q.where(eq(s.changesets.status, status)).orderBy(desc(s.changesets.createdAt)).limit(limit) : await q.orderBy(desc(s.changesets.createdAt)).limit(limit);
  const ids = rows.map((r) => r.id);
  const counts = ids.length ? await db.select({ id: s.changes.changesetId }).from(s.changes).where(inArray(s.changes.changesetId, ids)) : [];
  return rows.map((r) => ({ ...r, changeCount: counts.filter((c) => c.id === r.id).length }));
}

export type ChangeDetail = { id: string; entity: EntityKey; entityLabel: string; entityId: string; op: "create" | "update" | "delete"; data: Record<string, unknown>; before: Row | null; createdAt: Date };

export async function getChangeset(id: string) {
  const r = await db.select().from(s.changesets).where(eq(s.changesets.id, id)).limit(1);
  if (!r[0]) return null;
  const ch = await db.select().from(s.changes).where(eq(s.changes.changesetId, id)).orderBy(asc(s.changes.createdAt));
  const details: ChangeDetail[] = [];
  for (const c of ch) {
    if (!isEntity(c.entity)) continue;
    details.push({ id: c.id, entity: c.entity, entityLabel: CONTENT[c.entity].label, entityId: c.entityId, op: c.op, data: c.data, before: await getLive(c.entity, c.entityId), createdAt: c.createdAt });
  }
  return { ...r[0], changes: details };
}

export async function approveChangeset(id: string, userId: string, snapshot: string) {
  await db.transaction(async (tx) => {
    // read status + change list inside the transaction so nothing staged meanwhile slips through
    const cs = (await tx.select().from(s.changesets).where(eq(s.changesets.id, id)).limit(1))[0];
    if (!cs) throw new ContentError("Changeset tidak ditemukan", 404);
    if (cs.status !== "open") throw new ContentError("Changeset ini sudah diputuskan", 409);
    const ch = await tx.select().from(s.changes).where(eq(s.changes.changesetId, id)).orderBy(asc(s.changes.createdAt));
    if (!ch.length) throw new ContentError("Changeset kosong");
    if (changesetSnapshot(ch.map((c) => c.id)) !== snapshot)
      throw new ContentError("Ada perubahan baru di usulan ini sejak kamu membukanya. Muat ulang dan tinjau lagi sebelum menyetujui.", 409);
    for (const c of ch) {
      if (!isEntity(c.entity)) continue;
      const t = tableOf(c.entity);
      const label = CONTENT[c.entity].label;
      const before = ((await tx.select().from(t).where(eq(t.id, c.entityId)).limit(1))[0] as Row | undefined) ?? null;
      if (c.op === "delete") {
        if (before) await tx.delete(t).where(eq(t.id, c.entityId));
      } else if (c.op === "create") {
        const full = CONTENT[c.entity].input.parse(c.data) as Record<string, unknown>; // coerces JSON date strings
        await tx.insert(t).values({ ...full, id: c.entityId } as never);
      } else {
        if (!before) throw new ContentError(`${label} ${c.entityId} sudah tidak ada di situs. Buang perubahan itu lalu setujui lagi.`, 409);
        await tx.update(t).set(validate(c.entity, "update", c.data) as never).where(eq(t.id, c.entityId));
      }
      const after = c.op === "delete" ? null : ((await tx.select().from(t).where(eq(t.id, c.entityId)).limit(1))[0] as Row | undefined) ?? null;
      await tx.insert(s.revisions).values({ entity: c.entity, entityId: c.entityId, op: c.op, before, after, userId, changesetId: id });
    }
    await tx.update(s.changesets).set({ status: "approved", decidedAt: new Date(), decidedBy: userId }).where(and(eq(s.changesets.id, id), eq(s.changesets.status, "open")));
  });
}

export async function discardChangeset(id: string, userId: string) {
  await assertOpen(id);
  await db.update(s.changesets).set({ status: "discarded", decidedAt: new Date(), decidedBy: userId }).where(eq(s.changesets.id, id));
}

// ---------------- direct writes (admin forms) ----------------
export async function writeLive(entity: EntityKey, op: "create" | "update" | "delete", userId: string, data: unknown = {}, entityId?: string) {
  const t = tableOf(entity);
  const id = entityId ?? (op === "create" ? uid() : "");
  if (!id) throw new ContentError("id wajib diisi");
  const before = await getLive(entity, id);
  if (op !== "create" && !before) throw new ContentError("Data tidak ditemukan", 404);
  let after: Row | null = null;
  if (op === "delete") {
    await db.delete(t).where(eq(t.id, id));
  } else if (op === "create") {
    const clean = validate(entity, "create", data);
    await db.insert(t).values({ ...clean, id } as never);
    after = await getLive(entity, id);
  } else {
    const clean = validate(entity, "update", data);
    await db.update(t).set(clean as never).where(eq(t.id, id));
    after = await getLive(entity, id);
  }
  await db.insert(s.revisions).values({ entity, entityId: id, op, before, after, userId });
  return id;
}

/** Overlay used by public pages in preview: apply a changeset's changes to a list of live rows. */
export async function overlayRows<T extends Row>(entity: EntityKey, rows: T[], changesetId?: string | null): Promise<T[]> {
  if (!changesetId) return rows;
  const ch = await db.select().from(s.changes).where(and(eq(s.changes.changesetId, changesetId), eq(s.changes.entity, entity))).orderBy(asc(s.changes.createdAt));
  if (!ch.length) return rows;
  const map = new Map<string, T | null>(rows.map((r) => [r.id, r]));
  const order = rows.map((r) => r.id);
  for (const c of ch) {
    if (!map.has(c.entityId)) order.push(c.entityId);
    map.set(c.entityId, applyOne(map.get(c.entityId) ?? null, c.op, c.entityId, c.data) as T | null);
  }
  return order.map((id) => map.get(id)).filter((r): r is T => !!r);
}
