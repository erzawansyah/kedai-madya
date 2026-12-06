import type { EntityKey } from "@/lib/content/registry";

/** Human field labels per content entity, used by forms, the change review and history. */
export const FIELD_LABELS: Record<EntityKey, Record<string, string>> = {
  menuCategory: { name: "Nama kategori", description: "Keterangan", sort: "Urutan" },
  menuItem: { categoryId: "Kategori", name: "Nama", price: "Harga", tag: "Label", description: "Keterangan", available: "Tersedia", sort: "Urutan" },
  product: {
    slug: "Slug (alamat)", name: "Nama produk", short: "Nama pendek", weight: "Berat", roast: "Roasting", badge: "Badge", price: "Harga",
    shopeeUrl: "Link Shopee", lead: "Deskripsi", notes: "Catatan rasa", fit: "Cocok untuk", specs: "Spesifikasi", imageIds: "Foto",
    published: "Tampil di situs", sort: "Urutan",
  },
  post: {
    slug: "Slug (alamat)", title: "Judul", excerpt: "Ringkasan", body: "Isi artikel", dateLabel: "Tanggal (teks)", publishedAt: "Tanggal terbit",
    coverId: "Gambar sampul", headerPhotoId: "Foto header", source: "Sumber", published: "Tayang", featured: "Unggulan",
  },
  event: { dateLabel: "Waktu (teks)", startsAt: "Tanggal", title: "Judul", description: "Keterangan", posterId: "Poster", published: "Tayang" },
  galleryItem: { mediaId: "Foto", caption: "Keterangan foto", sort: "Urutan" },
  review: { author: "Nama pengulas", rating: "Bintang", text: "Isi ulasan", dateLabel: "Tanggal (teks)", source: "Sumber", sort: "Urutan" },
  book: {
    title: "Judul", authors: "Penulis", translators: "Penerjemah", publisher: "Penerbit", year: "Tahun terbit", language: "Bahasa", pages: "Jumlah halaman",
    genres: "Genre", categories: "Kategori", synopsis: "Sinopsis", isbn: "ISBN", coverId: "Sampul", spineColor: "Warna punggung",
    meta: "Info tambahan", onShelf: "Ada di rak", sourceId: "Id katalog lama", createdAt: "Dibuat",
  },
};

export const fieldLabel = (entity: string, key: string) => (FIELD_LABELS as Record<string, Record<string, string>>)[entity]?.[key] ?? key;

/** Fields that hold media ids (rendered as thumbnails in reviews). */
export const MEDIA_FIELDS = new Set(["coverId", "headerPhotoId", "posterId", "mediaId", "imageIds"]);
export const PRICE_FIELDS = new Set(["price"]);

/** Dashboard page that manages each entity. */
export const ADMIN_PATH: Record<EntityKey, string> = {
  menuCategory: "/admin/menu", menuItem: "/admin/menu", product: "/admin/produk", post: "/admin/blog", event: "/admin/agenda",
  galleryItem: "/admin/galeri", review: "/admin/ulasan", book: "/admin/buku",
};

/** Best public page to preview a change on. */
export function publicPathFor(entity: string, row: Record<string, unknown> | null, id: string): string {
  const slug = typeof row?.slug === "string" ? row.slug : null;
  switch (entity) {
    case "menuCategory": case "menuItem": return "/menu";
    case "product": return slug ? `/kopi/${slug}` : "/kopi";
    case "post": return slug ? `/blog/${slug}` : "/blog";
    case "galleryItem": return "/galeri";
    case "book": return row ? `/rak-buku/${encodeURIComponent(id)}` : "/rak-buku";
    default: return "/";
  }
}

export const OP_LABEL = { create: "Tambah", update: "Ubah", delete: "Hapus" } as const;
export const SOURCE_LABEL = { agent: "Asisten dashboard", mcp: "Agent luar (MCP)", admin: "Dashboard" } as const;
