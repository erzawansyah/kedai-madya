import "server-only";
import { and, eq, isNull, lt, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { createApiToken, randomToken, sha256 } from "@/lib/auth";
import { safeFetch } from "@/lib/net";
import { mcpUrl } from "./origin";

/* Minimal OAuth 2.1 authorization server for MCP clients (Claude connectors, ChatGPT, Gemini, CLIs).
 * - Public clients only (PKCE S256, token_endpoint_auth_method "none").
 * - Clients come from Dynamic Client Registration (RFC 7591) or from a Client ID Metadata Document
 *   (client_id is an https URL that serves the client's metadata).
 * - Access tokens are rows in api_tokens (kind "oauth"), so they show up and can be revoked in /admin/agent. */

export const SCOPE = "content";
export const ACCESS_TTL_SECONDS = 30 * 86400;
export const CODE_TTL_MS = 5 * 60_000;
/** A refresh token is valid for 90 days from its issue (rotation issues a new one with a new window). */
export const REFRESH_TTL_MS = 90 * 86400_000;

export class OAuthError extends Error {
  constructor(public code: string, public description: string, public status = 400) {
    super(description);
  }
}

export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [SCOPE],
    client_id_metadata_document_supported: true,
    service_documentation: `${origin}/llms.txt`,
  };
}

export function protectedResourceMetadata(origin: string) {
  return {
    resource: mcpUrl(origin),
    authorization_servers: [origin],
    bearer_methods_supported: ["header"],
    scopes_supported: [SCOPE],
    resource_name: "Kedai Madya CMS",
    resource_documentation: `${origin}/llms.txt`,
  };
}

// ---------------- redirect URIs ----------------
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** Allowed: https anywhere, or http on a loopback host (native/CLI clients). No fragments. */
export function isAllowedRedirectUri(raw: string): boolean {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return false;
  }
  if (u.hash || u.username || u.password) return false;
  if (u.protocol === "https:") return true;
  return u.protocol === "http:" && LOOPBACK.has(u.hostname);
}

/** Exact match, except loopback redirects may use any port (RFC 8252 section 7.3). */
export function redirectUriMatches(registered: string[], requested: string): boolean {
  if (registered.includes(requested)) return true;
  let r: URL;
  try {
    r = new URL(requested);
  } catch {
    return false;
  }
  if (r.protocol !== "http:" || !LOOPBACK.has(r.hostname)) return false;
  return registered.some((reg) => {
    try {
      const g = new URL(reg);
      return g.protocol === "http:" && g.hostname === r.hostname && g.pathname === r.pathname && g.search === r.search;
    } catch {
      return false;
    }
  });
}

// ---------------- clients ----------------
const registrationSchema = z.object({
  redirect_uris: z.array(z.string().max(500)).min(1).max(10),
  client_name: z.string().max(120).optional(),
  token_endpoint_auth_method: z.string().max(60).optional(),
  grant_types: z.array(z.string().max(60)).max(5).optional(),
  response_types: z.array(z.string().max(60)).max(5).optional(),
  scope: z.string().max(200).optional(),
});

/** RFC 7591 dynamic client registration for public clients. */
export async function registerClient(body: unknown) {
  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) throw new OAuthError("invalid_client_metadata", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  const m = parsed.data;
  const bad = m.redirect_uris.find((u) => !isAllowedRedirectUri(u));
  if (bad) throw new OAuthError("invalid_redirect_uri", `redirect_uri harus https atau http://localhost: ${bad}`);
  // A requested token_endpoint_auth_method other than "none" is not an error: we only issue public
  // clients and report "none" in the response, which RFC 7591 allows.
  if (m.grant_types?.some((g) => g !== "authorization_code" && g !== "refresh_token")) throw new OAuthError("invalid_client_metadata", "grant_types yang didukung: authorization_code, refresh_token");
  if (m.response_types?.some((r) => r !== "code")) throw new OAuthError("invalid_client_metadata", "response_types yang didukung: code");

  await pruneClients();
  const id = "mc_" + randomToken(18);
  const name = (m.client_name?.trim() || new URL(m.redirect_uris[0]).hostname).slice(0, 80);
  const now = new Date();
  await db.insert(s.oauthClients).values({ id, name, redirectUris: m.redirect_uris, createdAt: now });
  return {
    client_id: id,
    client_id_issued_at: Math.floor(+now / 1000),
    client_name: name,
    redirect_uris: m.redirect_uris,
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    scope: SCOPE,
  };
}

/** Delete registrations older than a day that never received a token, and expired codes. */
async function pruneClients() {
  const dayAgo = new Date(Date.now() - 86400_000);
  const used = db.selectDistinct({ c: s.apiTokens.clientId }).from(s.apiTokens).where(sql`${s.apiTokens.clientId} is not null`);
  await db.delete(s.oauthClients).where(and(lt(s.oauthClients.createdAt, dayAgo), notInArray(s.oauthClients.id, used), sql`${s.oauthClients.id} not like 'https://%'`)).catch(() => {});
  await db.delete(s.oauthCodes).where(lt(s.oauthCodes.expiresAt, new Date())).catch(() => {});
}

export type OAuthClient = { id: string; name: string; redirectUris: string[] };

const cimdSchema = z.object({ client_id: z.string(), client_name: z.string().max(120).optional(), redirect_uris: z.array(z.string().max(500)).min(1).max(10) });

/** Fetch a Client ID Metadata Document (client_id is an https URL). Cached in oauth_clients for an hour. */
async function resolveMetadataClient(clientId: string): Promise<OAuthClient | null> {
  let url: URL;
  try {
    url = new URL(clientId);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hash || url.username || url.password) return null;
  const cached = (await db.select().from(s.oauthClients).where(eq(s.oauthClients.id, clientId)).limit(1))[0];
  if (cached && Date.now() - +cached.createdAt < 3600_000) return { id: cached.id, name: cached.name, redirectUris: cached.redirectUris };
  try {
    // safeFetch: https only, every hop resolved and rejected if it points at a non-public address, size capped.
    const res = await safeFetch(url.toString(), { maxBytes: 20_000, accept: "application/json", timeoutMs: 5000 });
    const text = new TextDecoder().decode(res.bytes);
    const doc = cimdSchema.safeParse(JSON.parse(text));
    if (!doc.success || doc.data.client_id !== clientId) return null;
    const uris = doc.data.redirect_uris.filter(isAllowedRedirectUri);
    if (!uris.length) return null;
    const name = (doc.data.client_name?.trim() || url.hostname).slice(0, 80);
    await db.insert(s.oauthClients).values({ id: clientId, name, redirectUris: uris, createdAt: new Date() })
      .onConflictDoUpdate({ target: s.oauthClients.id, set: { name, redirectUris: uris, createdAt: new Date() } });
    return { id: clientId, name, redirectUris: uris };
  } catch {
    return cached ? { id: cached.id, name: cached.name, redirectUris: cached.redirectUris } : null;
  }
}

/** Look up a client by id. `allowFetch` resolves metadata-document clients (only after the user signed in). */
export async function getClient(clientId: string, allowFetch = false): Promise<OAuthClient | null> {
  if (!clientId || clientId.length > 500) return null;
  if (allowFetch && clientId.startsWith("https://")) return resolveMetadataClient(clientId);
  const r = (await db.select().from(s.oauthClients).where(eq(s.oauthClients.id, clientId)).limit(1))[0];
  return r ? { id: r.id, name: r.name, redirectUris: r.redirectUris } : null;
}

// ---------------- authorization request ----------------
export type AuthorizeParams = {
  clientId: string;
  redirectUri: string;
  state: string | null;
  codeChallenge: string;
  scope: string | null;
  resource: string | null;
};

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/**
 * Validate an authorization request.
 * - `fatal`: client or redirect_uri can't be trusted, show an error page (never redirect).
 * - `redirectError`: redirect back to the client with ?error=...
 */
export async function validateAuthorize(raw: Raw, allowFetch: boolean): Promise<
  { ok: true; client: OAuthClient; params: AuthorizeParams } | { ok: false; fatal: string } | { ok: false; redirectError: string; description: string; redirectUri: string; state: string | null }
> {
  const clientId = one(raw.client_id);
  const redirectUri = one(raw.redirect_uri);
  const state = one(raw.state) || null;
  if (!clientId) return { ok: false, fatal: "Parameter client_id tidak ada." };
  const client = await getClient(clientId, allowFetch);
  if (!client) return { ok: false, fatal: "Aplikasi ini belum terdaftar (client_id tidak dikenal). Coba hubungkan ulang dari aplikasinya." };
  const uri = redirectUri || (client.redirectUris.length === 1 ? client.redirectUris[0] : "");
  if (!uri || !redirectUriMatches(client.redirectUris, uri)) return { ok: false, fatal: "Alamat redirect_uri tidak cocok dengan yang didaftarkan aplikasi ini." };

  const fail = (redirectError: string, description: string) => ({ ok: false as const, redirectError, description, redirectUri: uri, state });
  if (one(raw.response_type) !== "code") return fail("unsupported_response_type", "response_type harus code");
  const codeChallenge = one(raw.code_challenge);
  if (!codeChallenge) return fail("invalid_request", "code_challenge (PKCE) wajib");
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(codeChallenge)) return fail("invalid_request", "code_challenge tidak valid");
  if ((one(raw.code_challenge_method) || "plain") !== "S256") return fail("invalid_request", "code_challenge_method harus S256");
  const scope = one(raw.scope) || null;
  if (scope && scope.split(" ").some((x) => x && x !== SCOPE && x !== "offline_access")) return fail("invalid_scope", `scope yang tersedia: ${SCOPE}`);
  const resource = one(raw.resource) || null;
  return { ok: true, client, params: { clientId: client.id, redirectUri: uri, state, codeChallenge, scope, resource } };
}

export function redirectWith(uri: string, params: Record<string, string | null | undefined>) {
  const u = new URL(uri);
  for (const [k, v] of Object.entries(params)) if (v != null) u.searchParams.set(k, v);
  return u.toString();
}

/** Create a single-use authorization code (only its hash is stored). */
export async function createAuthCode(userId: string, p: AuthorizeParams) {
  const code = randomToken(32);
  await db.insert(s.oauthCodes).values({
    codeHash: await sha256(code), clientId: p.clientId, userId, redirectUri: p.redirectUri,
    codeChallenge: p.codeChallenge, scope: p.scope, resource: p.resource, expiresAt: new Date(Date.now() + CODE_TTL_MS),
  });
  return code;
}

// ---------------- token endpoint ----------------
async function s256(verifier: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return Buffer.from(d).toString("base64url");
}

function tokenResponse(t: { token: string; refreshToken: string | null }) {
  return { access_token: t.token, token_type: "Bearer", expires_in: ACCESS_TTL_SECONDS, refresh_token: t.refreshToken ?? undefined, scope: SCOPE };
}

export async function exchangeCode(f: Record<string, string>) {
  const { code, code_verifier: verifier, client_id: clientId, redirect_uri: redirectUri } = f;
  if (!code || !verifier) throw new OAuthError("invalid_request", "code dan code_verifier wajib");
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) throw new OAuthError("invalid_grant", "code_verifier tidak valid");
  const hash = await sha256(code);
  // Single use: delete first, then validate what we removed.
  const row = (await db.delete(s.oauthCodes).where(eq(s.oauthCodes.codeHash, hash)).returning())[0];
  if (!row || +row.expiresAt < Date.now()) throw new OAuthError("invalid_grant", "Kode otorisasi tidak valid atau kedaluwarsa");
  if (clientId && clientId !== row.clientId) throw new OAuthError("invalid_grant", "client_id tidak cocok");
  if (redirectUri && redirectUri !== row.redirectUri) throw new OAuthError("invalid_grant", "redirect_uri tidak cocok");
  if ((await s256(verifier)) !== row.codeChallenge) throw new OAuthError("invalid_grant", "PKCE gagal: code_verifier tidak cocok");
  const client = await getClient(row.clientId);
  if (!client) throw new OAuthError("invalid_client", "Client tidak dikenal", 401);
  const t = await createApiToken(row.userId, client.name, { kind: "oauth", clientId: client.id, ttlSeconds: ACCESS_TTL_SECONDS, withRefresh: true });
  return tokenResponse(t);
}

/** Revoke every token a user holds for one client (the refresh-token family). */
async function revokeFamily(userId: string, clientId: string) {
  await db.update(s.apiTokens).set({ revokedAt: new Date() })
    .where(and(eq(s.apiTokens.userId, userId), eq(s.apiTokens.clientId, clientId), eq(s.apiTokens.kind, "oauth"), isNull(s.apiTokens.revokedAt)));
}

/**
 * Rotating refresh tokens (OAuth 2.1 / RFC 9700 section 4.14):
 * - each refresh token is single use and expires REFRESH_TTL_MS after it was issued (row createdAt);
 * - presenting a refresh token whose row is already revoked/rotated means it leaked or was replayed:
 *   every token of that user for that client is revoked and the request fails with invalid_grant.
 */
export async function refreshAccessToken(f: Record<string, string>) {
  const refresh = f.refresh_token;
  if (!refresh) throw new OAuthError("invalid_request", "refresh_token wajib");
  const hash = await sha256(refresh);
  const old = (await db.select().from(s.apiTokens).where(and(eq(s.apiTokens.refreshHash, hash), eq(s.apiTokens.kind, "oauth"))).limit(1))[0];
  if (!old || !old.clientId) throw new OAuthError("invalid_grant", "refresh_token tidak valid");
  if (f.client_id && f.client_id !== old.clientId) throw new OAuthError("invalid_grant", "client_id tidak cocok");
  if (old.revokedAt) {
    await revokeFamily(old.userId, old.clientId);
    throw new OAuthError("invalid_grant", "refresh_token sudah dipakai atau dicabut; semua token untuk aplikasi ini dicabut. Hubungkan ulang.");
  }
  if (+old.createdAt + REFRESH_TTL_MS < Date.now()) {
    await db.update(s.apiTokens).set({ revokedAt: new Date() }).where(and(eq(s.apiTokens.id, old.id), isNull(s.apiTokens.revokedAt)));
    throw new OAuthError("invalid_grant", "refresh_token kedaluwarsa. Hubungkan ulang.");
  }
  const user = (await db.select().from(s.users).where(eq(s.users.id, old.userId)).limit(1))[0];
  if (!user || user.disabled) throw new OAuthError("invalid_grant", "Akun tidak aktif");
  // Rotate: revoke the old pair only if it is still active. Losing this race means the same refresh
  // token was presented twice, which is treated as reuse.
  const revoked = await db.update(s.apiTokens).set({ revokedAt: new Date() }).where(and(eq(s.apiTokens.id, old.id), isNull(s.apiTokens.revokedAt))).returning({ id: s.apiTokens.id });
  if (!revoked.length) {
    await revokeFamily(old.userId, old.clientId);
    throw new OAuthError("invalid_grant", "refresh_token sudah dipakai; semua token untuk aplikasi ini dicabut. Hubungkan ulang.");
  }
  const t = await createApiToken(old.userId, old.name, { kind: "oauth", clientId: old.clientId, ttlSeconds: ACCESS_TTL_SECONDS, withRefresh: true });
  return tokenResponse(t);
}
