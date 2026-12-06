import { corsJson, preflight } from "@/lib/mcp/cors";
import { OAuthError, exchangeCode, refreshAccessToken } from "@/lib/mcp/oauth";

/** OAuth token endpoint: authorization_code (PKCE) and refresh_token (rotating). */
export const dynamic = "force-dynamic";

async function readForm(req: Request): Promise<Record<string, string>> {
  const type = req.headers.get("content-type") ?? "";
  const text = await req.text();
  if (text.length > 10_000) throw new OAuthError("invalid_request", "Body terlalu besar");
  if (type.includes("application/json")) {
    const j = JSON.parse(text) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(j).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  }
  return Object.fromEntries(new URLSearchParams(text));
}

/** Public clients may still send HTTP Basic with an empty secret; take the client_id from it. */
function basicClientId(req: Request): string | undefined {
  const m = req.headers.get("authorization")?.match(/^Basic\s+(.+)$/i);
  if (!m) return undefined;
  try {
    return decodeURIComponent(Buffer.from(m[1], "base64").toString("utf8").split(":")[0]);
  } catch {
    return undefined;
  }
}

export async function POST(req: Request) {
  try {
    let form: Record<string, string>;
    try {
      form = await readForm(req);
    } catch (e) {
      if (e instanceof OAuthError) throw e;
      throw new OAuthError("invalid_request", "Body tidak bisa dibaca");
    }
    form.client_id ||= basicClientId(req) ?? "";
    switch (form.grant_type) {
      case "authorization_code":
        return corsJson(await exchangeCode(form));
      case "refresh_token":
        return corsJson(await refreshAccessToken(form));
      default:
        throw new OAuthError("unsupported_grant_type", "grant_type yang didukung: authorization_code, refresh_token");
    }
  } catch (e) {
    if (e instanceof OAuthError) return corsJson({ error: e.code, error_description: e.description }, { status: e.status });
    console.error("[oauth/token] failed:", (e as Error).message);
    return corsJson({ error: "server_error" }, { status: 500 });
  }
}

export const OPTIONS = () => preflight();
