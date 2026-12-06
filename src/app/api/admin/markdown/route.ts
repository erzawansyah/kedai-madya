import { marked } from "marked";
import sanitizeHtml from "sanitize-html";
import { guard } from "../_guard";

export const dynamic = "force-dynamic";

/** POST { markdown } -> { html }: sanitised preview for the blog editor. */
export async function POST(req: Request) {
  const u = await guard(req, { mutate: true });
  if (u instanceof Response) return u;
  let md = "";
  try { md = String(((await req.json()) as { markdown?: unknown }).markdown ?? ""); } catch { return Response.json({ error: "Data tidak valid" }, { status: 400 }); }
  if (md.length > 60_000) return Response.json({ error: "Teks terlalu panjang" }, { status: 413 });
  const raw = await marked.parse(md, { gfm: true, breaks: false });
  const html = sanitizeHtml(raw, {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "h1", "h2", "figure", "figcaption"]),
    allowedAttributes: { a: ["href", "title"], img: ["src", "alt", "title", "width", "height"] },
    allowedSchemes: ["http", "https", "mailto"],
    allowedSchemesByTag: { img: ["http", "https"] },
    allowProtocolRelative: false,
  });
  return Response.json({ html });
}
