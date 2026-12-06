import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/content/read";
export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { site } = await getSettings();
  return {
    name: site.name,
    short_name: "Madya",
    description: site.description,
    start_url: "/",
    display: "standalone",
    background_color: "#f7f5ef",
    theme_color: "#26301f",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/brand/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
