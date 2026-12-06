import "server-only";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import { imageSize } from "image-size";
import { db, schema as s } from "@/db";
import { safeFetch } from "./net";

/** Uploaded and seeded media live in UPLOAD_DIR (a Docker volume in production) and are served by /media/[...path]. */
export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR ?? "./data/uploads");
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };
export const ALLOWED_MIME = Object.keys(EXT);
export const MAX_UPLOAD = 10 * 1024 * 1024;

export function sniffMime(buf: Uint8Array): string | null {
  const b = buf;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  if (String.fromCharCode(...b.slice(4, 12)) === "ftypavif") return "image/avif";
  return null;
}

export async function saveMedia(buf: Uint8Array, opts: { alt?: string; aiGenerated?: boolean; credit?: string | null; folder?: string } = {}) {
  if (buf.byteLength > MAX_UPLOAD) throw new Error("File terlalu besar (maks 10 MB)");
  const mime = sniffMime(buf);
  if (!mime) throw new Error("Format gambar tidak didukung (JPG, PNG, WebP, GIF, AVIF)");
  const id = crypto.randomUUID();
  const d = new Date();
  const rel = path.posix.join(opts.folder ?? `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}`, `${id}.${EXT[mime]}`);
  const abs = path.join(UPLOAD_DIR, ...rel.split("/"));
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, buf);
  let width: number | null = null, height: number | null = null;
  try { const dim = imageSize(buf); width = dim.width ?? null; height = dim.height ?? null; } catch {}
  await db.insert(s.media).values({ id, path: rel, mime, width, height, alt: (opts.alt ?? "").slice(0, 300), aiGenerated: !!opts.aiGenerated, credit: opts.credit ?? null });
  return { id, path: rel, mime, width, height };
}

/** Download an image from a public https URL (agent/MCP tool). Blocks local/private hosts. */
export async function saveMediaFromUrl(url: string, opts: { alt?: string; aiGenerated?: boolean; credit?: string | null } = {}) {
  const { bytes } = await safeFetch(url, { maxBytes: MAX_UPLOAD, accept: "image/*" });
  return saveMedia(bytes, opts);
}

export async function readMedia(rel: string) {
  const abs = path.resolve(UPLOAD_DIR, ...rel.split("/"));
  if (!abs.startsWith(UPLOAD_DIR + path.sep)) throw new Error("bad path");
  return readFile(abs);
}
