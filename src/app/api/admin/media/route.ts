import { desc, like, or, count, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { saveMedia, MAX_UPLOAD } from "@/lib/media";
import { toItem } from "@/components/admin/media";
import { guard } from "../_guard";

export const dynamic = "force-dynamic";
const PAGE = 48;

/** GET ?q=&page= -> { items, hasMore }: media library for the picker. */
export async function GET(req: Request) {
  const u = await guard(req);
  if (u instanceof Response) return u;
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  const page = Math.max(1, parseInt(sp.get("page") ?? "1", 10) || 1);
  const where = q ? or(like(s.media.alt, `%${q}%`), like(s.media.path, `%${q}%`), eq(s.media.id, q)) : undefined;
  const rows = await db.select().from(s.media).where(where).orderBy(desc(s.media.createdAt)).limit(PAGE + 1).offset((page - 1) * PAGE);
  const [{ n }] = await db.select({ n: count() }).from(s.media).where(where);
  return Response.json({ items: rows.slice(0, PAGE).map(toItem), hasMore: rows.length > PAGE, total: n });
}

/** POST multipart { file, alt, aiGenerated, credit, folder } -> { item }. */
export async function POST(req: Request) {
  const u = await guard(req, { mutate: true });
  if (u instanceof Response) return u;
  let fd: FormData;
  try { fd = await req.formData(); } catch { return Response.json({ error: "Data unggahan tidak valid" }, { status: 400 }); }
  const file = fd.get("file");
  if (!file || typeof file === "string" || file.size === 0) return Response.json({ error: "Pilih file gambar dulu" }, { status: 400 });
  if (file.size > MAX_UPLOAD) return Response.json({ error: "File terlalu besar (maks 10 MB)" }, { status: 413 });
  const ai = fd.get("aiGenerated") === "1";
  let alt = String(fd.get("alt") ?? "").trim().slice(0, 300);
  if (ai && alt && !/^ilustrasi:/i.test(alt)) alt = `Ilustrasi: ${alt}`;
  const folderRaw = String(fd.get("folder") ?? "").trim();
  const folder = /^[a-z0-9-]{1,30}$/.test(folderRaw) ? folderRaw : undefined;
  const credit = String(fd.get("credit") ?? "").trim().slice(0, 200) || null;
  try {
    const saved = await saveMedia(new Uint8Array(await file.arrayBuffer()), { alt, aiGenerated: ai, credit, folder });
    const row = (await db.select().from(s.media).where(eq(s.media.id, saved.id)).limit(1))[0];
    return Response.json({ item: toItem(row) });
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
