import type { Metadata } from "next";

/** Per-page metadata with Open Graph defaults. Relative URLs resolve against metadataBase (root layout). */
export function pageMeta(o: { title?: string; description: string; path: string; image?: string | null; type?: "website" | "article" }): Metadata {
  const image = o.image ?? "/media/seed/halaman.webp";
  return {
    ...(o.title ? { title: o.title } : {}),
    description: o.description,
    alternates: { canonical: o.path },
    openGraph: {
      type: o.type ?? "website",
      locale: "id_ID",
      siteName: "Kedai Madya",
      url: o.path,
      ...(o.title ? { title: o.title } : {}),
      description: o.description,
      images: [{ url: image }],
    },
  };
}
