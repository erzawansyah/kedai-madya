import { getMenu, getSettings, listBooks, listEvents, listPosts, listProducts, listReviews } from "@/lib/content/read";
import { clock, hoursLine, rupiah, score, siteUrl, tzLabel, waDisplay } from "@/components/site/format";

export const dynamic = "force-dynamic";

/** llms-full.txt: the whole public site as one Markdown document, generated from live content. */
export async function GET() {
  const base = siteUrl();
  const [settings, menu, products, posts, events, books, reviews] = await Promise.all([
    getSettings(), getMenu(), listProducts(), listPosts(), listEvents(), listBooks(), listReviews(),
  ]);
  const { site, hours, rating, links } = settings;
  const out: string[] = [];
  const push = (...lines: string[]) => out.push(...lines);

  push(`# ${site.name}`, "", `> ${site.description}`, "");
  push(
    "## Info kedai",
    `- Nama: ${site.name}`,
    `- Tagline: ${site.tagline}`,
    `- Alamat: ${site.address} (${site.district})`,
    `- Koordinat: ${site.lat}, ${site.lng}`,
    `- Google Maps: ${site.mapsUrl}`,
    `- Rute: ${site.routeUrl}`,
    `- Jam buka: ${hoursLine(hours)} (zona waktu ${hours.timezone})${hours.note ? `. ${hours.note}` : ""}`,
    `- WhatsApp: ${waDisplay(site.whatsapp)} (https://wa.me/${site.whatsapp})`,
    `- Instagram: @${site.instagram} (https://www.instagram.com/${site.instagram}/)`,
    ...(rating.count > 0 ? [`- Rating ${rating.source}: ${score(rating.score)} dari 5, ${rating.count} ulasan`] : []),
    ...(links.shopee ? [`- Toko Shopee: ${links.shopee}`] : []),
    ...(links.remi ? [`- Remi Kampung Madya (permainan kartu online): ${links.remi}`] : []),
    `- Situs: ${base}/`,
    "",
  );

  push("## Menu dan harga", "", `Harga dalam rupiah, dari kartu menu di meja; bisa berubah. Pesan lewat WhatsApp atau langsung di kasir. Halaman: ${base}/menu`, "");
  for (const c of menu) {
    const items = c.items.filter((i) => i.available);
    if (!items.length) continue;
    push(`### ${c.name}${c.description ? ` (${c.description})` : ""}`, "");
    for (const i of items) push(`- ${i.name}: ${rupiah(i.price)}${i.tag ? ` [${i.tag}]` : ""}${i.description ? `. ${i.description}` : ""}`);
    push("");
  }

  if (products.length) {
    push("## Kopi kemasan (Madya Coffee House)", "");
    for (const p of products) {
      push(`### ${p.name}`, "", `- Harga: ${rupiah(p.price)}`, `- Jenis: ${p.short}, ${p.weight}, ${p.roast}`, `- Halaman: ${base}/kopi/${p.slug}`);
      if (p.shopeeUrl) push(`- Beli di Shopee: ${p.shopeeUrl}`);
      if (p.notes.length) push(`- Catatan rasa: ${p.notes.join(", ")}`);
      if (p.fit.length) push(`- Cocok untuk: ${p.fit.join(", ")}`);
      for (const s of p.specs) push(`- ${s.label}: ${s.value}`);
      push("", p.lead, "");
    }
  }

  if (events.length) {
    push("## Agenda", "", "Acara yang pernah atau akan digelar. Jadwal terbaru diumumkan di Instagram.", "");
    for (const e of events) push(`- ${e.dateLabel}: ${e.title}${e.description ? `. ${e.description}` : ""}`);
    push("");
  }

  if (reviews.length) {
    push("## Ulasan Google (kutipan)", "");
    for (const r of reviews) push(`- "${r.text}" (${r.author}, ${r.rating}/5, ${r.source})`);
    push("");
  }

  if (posts.length) {
    push("## Blog", "");
    for (const p of posts) {
      push(`### ${p.title}`, "", `${p.dateLabel} · ${base}/blog/${p.slug}`, "", p.body.trim(), "");
      if (p.source) push(`Sumber: ${p.source}`, "");
    }
  }

  if (books.length) {
    push("## Rak buku", "", `Buku dibaca di tempat. Katalog: ${base}/rak-buku`, "");
    for (const b of books) push(`- ${b.title}${b.authors.length ? ` — ${b.authors.join(", ")}` : ""}${b.year ? ` (${b.year})` : ""}${b.onShelf ? "" : " [sedang tidak di rak]"}`);
    push("");
  }

  push(`_Dibuat otomatis dari isi situs. Semua jam dalam ${tzLabel(hours.timezone)} (buka ${clock(hours.open)}, tutup ${clock(hours.close)})._`, "");

  return new Response(out.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}
