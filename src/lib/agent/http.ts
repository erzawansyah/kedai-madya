import "server-only";

/* Small helpers for the assistant route handlers. */

export const jsonError = (error: string, status: number) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Reject cross-site POSTs (cookies are SameSite=Lax already; this is a second fence). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return !!host && new URL(origin).host === host.split(",")[0].trim();
  } catch {
    return false;
  }
}

/** Absolute site origin for links the tools return. */
export function siteOrigin(req: Request) {
  const env = process.env.SITE_URL?.trim().replace(/\/+$/, "");
  if (env) return env;
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  const host = req.headers.get("x-forwarded-host")?.split(",")[0].trim();
  if (proto && host) return `${proto}://${host}`;
  return new URL(req.url).origin;
}

export const NOT_CONFIGURED =
  "Asisten belum aktif: ANTHROPIC_API_KEY belum diisi di server. Tambahkan ke file .env lalu jalankan ulang aplikasinya.";
