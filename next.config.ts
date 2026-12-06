import type { NextConfig } from "next";

// Cache Components is off on purpose: every public page reads the CMS database (and may show
// an unapproved changeset in preview), so pages render dynamically per request. SQLite reads
// are cheap at this traffic level.
const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["@libsql/client", "libsql", "@anthropic-ai/claude-agent-sdk", "sanitize-html"],
  images: { unoptimized: true },
  experimental: { serverActions: { bodySizeLimit: "12mb" } },
  async headers() {
    const base = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ];
    return [
      { source: "/:path*", headers: base },
      { source: "/admin/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Content-Security-Policy", value: "frame-ancestors 'none'" }] },
      { source: "/oauth/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "Content-Security-Policy", value: "frame-ancestors 'none'" }] },
    ];
  },
};

export default nextConfig;
