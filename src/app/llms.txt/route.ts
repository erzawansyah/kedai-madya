import { getSettings, listPosts, listProducts } from "@/lib/content/read";
import { hoursLine, rupiah, siteUrl } from "@/components/site/format";

export const dynamic = "force-dynamic";

/** llms.txt (https://llmstxt.org): a short, link-first map of the site for AI agents. Live content only. */
export async function GET() {
  const base = siteUrl();
  const [{ site, hours }, products, posts] = await Promise.all([getSettings(), listProducts(), listPosts()]);
  const L = (path: string, title: string, desc: string) => `- [${title}](${base}${path}): ${desc}`;

  const out = [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    `${site.name} adalah kedai kopi dan makan di ${site.address}. Buka ${hoursLine(hours).replace(/^./, (c) => c.toLowerCase())}. Pesan dan tanya lewat WhatsApp +${site.whatsapp}. Bahasa situs: Indonesia.`,
    "",
    `Agen AI: versi teks lengkap (menu dengan harga, produk, semua artikel, agenda, daftar buku) ada di ${base}/llms-full.txt`,
    "",
    "## Halaman utama",
    L("/", "Beranda", "gambaran singkat kedai, jam buka, ulasan, dan lokasi"),
    L("/menu", "Menu dan harga", "semua menu minuman dan makanan dengan harga dalam rupiah; pesanan dikirim lewat WhatsApp"),
    L("/kopi", "Kopi Gunung Arjuno", "kopi kemasan Madya Coffee House untuk dibawa pulang"),
    L("/kunjungi", "Kunjungi", "alamat, jam buka, patokan, dan rute Google Maps"),
    L("/rak-buku", "Rak buku", "katalog buku yang bisa dibaca di tempat"),
    L("/blog", "Blog", "cerita kedai dan agenda acara"),
    L("/galeri", "Galeri", "foto kedai"),
    L("/jelajah", "Jelajah 3D", "rekonstruksi 3D kedai yang dijelajahi dengan menggulir"),
    "",
    "## Kopi",
    ...products.map((p) => L(`/kopi/${p.slug}`, p.name, `${p.short}, ${p.weight}, ${p.roast}, ${rupiah(p.price)}`)),
    "",
    "## Blog",
    ...posts.map((p) => L(`/blog/${p.slug}`, p.title, p.excerpt)),
    "",
    "## Optional",
    L("/llms-full.txt", "Teks lengkap", "seluruh isi situs dalam satu file Markdown"),
    L("/sitemap.xml", "Sitemap", "daftar semua URL publik"),
    L("/api/mcp", "MCP untuk pengelola", "server MCP (Streamable HTTP) untuk mengelola konten; butuh login OAuth atau token pengelola"),
    "",
  ];
  return new Response(out.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}
