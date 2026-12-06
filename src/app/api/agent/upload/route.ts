import { z } from "zod";
import { getUser } from "@/lib/auth";
import { saveMedia, MAX_UPLOAD } from "@/lib/media";
import { mediaUrl } from "@/lib/content/read";
import { jsonError, sameOrigin } from "@/lib/agent/http";
import type { Attachment } from "@/lib/agent/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_FILES = 6;
const Alt = z.string().trim().max(300);

/** POST multipart (file[], optional alt[]) -> { media: Attachment[] }. Photos attached in the assistant chat. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return jsonError("Sesi kamu sudah habis. Silakan masuk lagi.", 401);
  if (!sameOrigin(req)) return jsonError("Permintaan ditolak.", 403);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonError("Unggahan tidak valid.", 400);
  }
  const files = form.getAll("file").filter((f): f is File => f instanceof File && f.size > 0);
  const alts = form.getAll("alt");
  if (!files.length) return jsonError("Tidak ada foto yang diunggah.", 400);
  if (files.length > MAX_FILES) return jsonError(`Maksimal ${MAX_FILES} foto sekali kirim.`, 400);
  const tooBig = files.find((f) => f.size > MAX_UPLOAD);
  if (tooBig) return jsonError(`${tooBig.name}: file terlalu besar (maks 10 MB).`, 400);

  const out: Attachment[] = [];
  for (const [i, f] of files.entries()) {
    const a = Alt.safeParse(typeof alts[i] === "string" ? alts[i] : "");
    const alt = a.success ? a.data : "";
    try {
      const m = await saveMedia(new Uint8Array(await f.arrayBuffer()), { alt });
      out.push({ id: m.id, url: mediaUrl(m.path), alt });
    } catch (e) {
      return jsonError(`${f.name}: ${e instanceof Error ? e.message : "gagal disimpan"}`, 400);
    }
  }
  return Response.json({ media: out }, { headers: { "Cache-Control": "no-store" } });
}
