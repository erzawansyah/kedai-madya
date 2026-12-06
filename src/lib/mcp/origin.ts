/** Public origin of the site, used in OAuth metadata, the MCP URL shown to admins and tool links.
 * SITE_URL wins (set it in production behind a proxy); otherwise derive it from forwarded headers. */

function fromEnv(): string | null {
  const v = process.env.SITE_URL?.trim();
  if (!v) return null;
  try {
    return new URL(v).origin;
  } catch {
    return null;
  }
}

/** Origin from a header bag (Request.headers or next/headers `headers()`), with an optional fallback URL. */
export function originFromHeaders(h: Headers, fallbackUrl?: string): string {
  const env = fromEnv();
  if (env) return env;
  const host = h.get("x-forwarded-host")?.split(",")[0].trim() || h.get("host")?.trim();
  if (host) {
    const fwdProto = h.get("x-forwarded-proto")?.split(",")[0].trim();
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host);
    const proto = fwdProto === "http" || fwdProto === "https" ? fwdProto
      : local ? "http"
      : fallbackUrl ? new URL(fallbackUrl).protocol.replace(":", "")
      : "https";
    return `${proto}://${host}`;
  }
  if (fallbackUrl) return new URL(fallbackUrl).origin;
  return "http://localhost:3000";
}

export const originFromRequest = (req: Request) => originFromHeaders(req.headers, req.url);

export const mcpUrl = (origin: string) => `${origin}/api/mcp`;
export const resourceMetadataUrl = (origin: string) => `${origin}/.well-known/oauth-protected-resource`;
