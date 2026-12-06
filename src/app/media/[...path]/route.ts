import { readMedia } from "@/lib/media";

const TYPES: Record<string, string> = { webp: "image/webp", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", avif: "image/avif" };

/** Serves uploaded/seeded media from UPLOAD_DIR. Files are immutable (uuid names), so cache hard. */
export async function GET(_req: Request, ctx: RouteContext<"/media/[...path]">) {
  const { path } = await ctx.params;
  const rel = path.map(decodeURIComponent).join("/");
  const ext = rel.split(".").pop()?.toLowerCase() ?? "";
  if (!TYPES[ext] || rel.includes("..")) return new Response("Not found", { status: 404 });
  try {
    const buf = await readMedia(rel);
    return new Response(new Uint8Array(buf), { headers: { "Content-Type": TYPES[ext], "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
