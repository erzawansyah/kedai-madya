import { clientKeyFromHeaders } from "@/lib/auth";
import { corsJson, preflight } from "@/lib/mcp/cors";
import { OAuthError, registerClient } from "@/lib/mcp/oauth";

/** RFC 7591 dynamic client registration (public clients only). */
export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;
const RATE_LIMIT = 20; // registrations per client per hour
const RATE_WINDOW_MS = 3600_000;

/* In-memory, per-process rate limit (one Node process in our deployment). The client key is the real IP
 * only with TRUST_PROXY=1 (see clientKeyFromHeaders); otherwise all callers share one bucket per host. */
const hits = new Map<string, number[]>();

function rateLimited(key: string): boolean {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.length || v[v.length - 1] < now - RATE_WINDOW_MS) hits.delete(k);
  }
  const list = (hits.get(key) ?? []).filter((t) => t > now - RATE_WINDOW_MS);
  if (list.length >= RATE_LIMIT) {
    hits.set(key, list);
    return true;
  }
  list.push(now);
  hits.set(key, list);
  return false;
}

/** Read the body without buffering more than `max` bytes. Returns null when it is too large. */
async function readCapped(req: Request, max: number): Promise<string | null> {
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(req: Request) {
  if (rateLimited(clientKeyFromHeaders(req.headers))) {
    return corsJson({ error: "too_many_requests", error_description: "Terlalu banyak pendaftaran client. Coba lagi nanti." }, { status: 429, headers: { "Retry-After": "3600" } });
  }
  const text = await readCapped(req, MAX_BODY_BYTES);
  if (text === null) return corsJson({ error: "invalid_client_metadata", error_description: "Body terlalu besar (maks. 16 KB)" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return corsJson({ error: "invalid_client_metadata", error_description: "Body harus JSON" }, { status: 400 });
  }
  try {
    return corsJson(await registerClient(body), { status: 201 });
  } catch (e) {
    if (e instanceof OAuthError) return corsJson({ error: e.code, error_description: e.description }, { status: e.status });
    console.error("[oauth/register] failed:", (e as Error).message);
    return corsJson({ error: "server_error" }, { status: 500 });
  }
}

export const OPTIONS = () => preflight();
