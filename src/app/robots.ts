import type { MetadataRoute } from "next";
import { siteUrl } from "@/components/site/format";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/oauth"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
