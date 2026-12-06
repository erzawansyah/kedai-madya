import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, count, eq, gt, isNull, lt, ne } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, schema as s } from "@/db";

/* Session auth for /admin: random session id in an httpOnly cookie, stored in `sessions`.
 * Personal/OAuth access tokens for /api/mcp: random secret, sha256 stored in `api_tokens`. */

export const SESSION_COOKIE = "madya_session";
const SESSION_DAYS = 14;

export type SessionUser = { id: string; username: string; name: string; role: "owner" | "editor" };

export const hashPassword = (pw: string) => bcrypt.hash(pw, 12);
export const verifyPassword = (pw: string, hash: string) => bcrypt.compare(pw, hash);

export function randomToken(bytes = 32) {
  const b = new Uint8Array(bytes);
  crypto.getRandomValues(b);
  return Buffer.from(b).toString("base64url");
}
export async function sha256(v: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v));
  return Buffer.from(d).toString("hex");
}

/* Login throttling (all buckets count FAILED attempts in a sliding 15-minute window):
 * - Per client ("ip:<key>"): 20 failures blocks that client. This is the main brute-force brake.
 *   The client key is the real IP only when TRUST_PROXY=1 (we sit behind our own reverse proxy, which
 *   APPENDS the peer address, so the RIGHT-most X-Forwarded-For entry, or X-Real-IP, is trustworthy; the
 *   left-most entries are client-supplied). Without TRUST_PROXY the headers are spoofable, so every
 *   request for the same Host shares one bucket: limits still apply, at the cost of being global.
 * - Per username ("u:<name>"): 30 failures from ANY client blocks further attempts on that account,
 *   which stops distributed guessing. To keep a third party from trivially locking the owner out, a
 *   client that signed in successfully as that user in the last 30 days ("ok:<name>:<ip>") is exempt
 *   from the username bucket (but never from its own client bucket). The exemption needs a real IP, so
 *   it only exists with TRUST_PROXY=1. Locking an account out from new clients needs 30 failures in
 *   15 minutes, i.e. at least two clients at the per-client limit.
 * - Unknown usernames are checked against a dummy hash so timing does not reveal which accounts exist. */
const WINDOW_MS = 15 * 60_000;
const MAX_FAILS_CLIENT = 20;
const MAX_FAILS_USER = 30;
const KNOWN_CLIENT_MS = 30 * 86400_000;

/** bcrypt hash of a random secret, computed once; compared against when the username does not exist. */
let dummy: Promise<string> | undefined;
const dummyHash = () => (dummy ??= bcrypt.hash(randomToken(16), 12));

const trustProxy = () => process.env.TRUST_PROXY === "1";

/** Rate-limit key for the requesting client (see the comment above). */
export function clientKeyFromHeaders(h: Headers): string {
  if (trustProxy()) {
    const xff = h.get("x-forwarded-for")?.split(",").map((x) => x.trim()).filter(Boolean);
    const ip = xff?.length ? xff[xff.length - 1] : h.get("x-real-ip")?.trim();
    if (ip) return ip.slice(0, 64);
  }
  return "host:" + (h.get("host") ?? "local").toLowerCase().slice(0, 200);
}

async function failCount(key: string) {
  const since = new Date(Date.now() - WINDOW_MS);
  const r = await db.select({ n: count() }).from(s.loginAttempts).where(and(eq(s.loginAttempts.key, key), gt(s.loginAttempts.at, since), eq(s.loginAttempts.ok, false)));
  return r[0]?.n ?? 0;
}

async function isKnownClient(key: string) {
  const since = new Date(Date.now() - KNOWN_CLIENT_MS);
  const r = await db.select({ id: s.loginAttempts.id }).from(s.loginAttempts).where(and(eq(s.loginAttempts.key, key), gt(s.loginAttempts.at, since), eq(s.loginAttempts.ok, true))).limit(1);
  return r.length > 0;
}

/** Check credentials (rate-limited). Returns the user or an error message in Indonesian. */
export async function checkLogin(username: string, password: string): Promise<{ user: SessionUser } | { error: string }> {
  const client = clientKeyFromHeaders(await headers());
  const uname = username.trim().toLowerCase().slice(0, 64);
  const knownKey = `ok:${uname}:${client}`;
  const blocked =
    (await failCount(`ip:${client}`)) >= MAX_FAILS_CLIENT ||
    ((await failCount(`u:${uname}`)) >= MAX_FAILS_USER && !(trustProxy() && (await isKnownClient(knownKey))));
  if (blocked) return { error: "Terlalu banyak percobaan gagal. Coba lagi 15 menit lagi." };
  const u = (await db.select().from(s.users).where(eq(s.users.username, uname)).limit(1))[0];
  const pwOk = await verifyPassword(password.slice(0, 200), u?.passwordHash ?? (await dummyHash()));
  const ok = !!u && !u.disabled && pwOk;
  if (ok) await db.insert(s.loginAttempts).values({ key: knownKey, ok: true });
  else await db.insert(s.loginAttempts).values([{ key: `u:${uname}`, ok: false }, { key: `ip:${client}`, ok: false }]);
  // Occasional cleanup of rows past every window.
  if (Math.random() < 0.02) await db.delete(s.loginAttempts).where(lt(s.loginAttempts.at, new Date(Date.now() - KNOWN_CLIENT_MS))).catch(() => {});
  if (!ok || !u) return { error: "Username atau password salah." };
  return { user: { id: u.id, username: u.username, name: u.name, role: u.role } };
}

/** Validate a post-login redirect target: same-origin relative path only ("/x"), never "//host",
 * "/\host", a scheme, backslashes or control characters (browsers strip tabs/newlines, turning
 * "/<TAB>/evil" into "//evil"). Returns `fallback` when unsafe. */
export function safeNextPath(raw: unknown, fallback = "/admin"): string {
  if (typeof raw !== "string" || !raw || raw.length > 1000) return fallback;
  if (raw[0] !== "/" || raw[1] === "/" || raw[1] === "\\") return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return fallback;
  try {
    const base = "http://same-origin.invalid";
    const u = new URL(raw, base);
    if (u.origin !== base) return fallback;
    return u.pathname + u.search + u.hash;
  } catch {
    return fallback;
  }
}

/** Sign a user out everywhere and revoke all their API/OAuth tokens (password reset, disabling).
 * `keepCurrentSession` keeps the caller's current session when they act on their own account. */
export async function revokeAllAccess(userId: string, keepCurrentSession = false) {
  const current = keepCurrentSession ? (await cookies()).get(SESSION_COOKIE)?.value : undefined;
  const keep = current ? await sha256(current) : null;
  await db.delete(s.sessions).where(keep ? and(eq(s.sessions.userId, userId), ne(s.sessions.id, keep)) : eq(s.sessions.userId, userId));
  await db.update(s.apiTokens).set({ revokedAt: new Date() }).where(and(eq(s.apiTokens.userId, userId), isNull(s.apiTokens.revokedAt)));
}

export async function createSession(userId: string) {
  const id = randomToken(32);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await db.insert(s.sessions).values({ id: await sha256(id), userId, expiresAt });
  (await cookies()).set(SESSION_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1", path: "/", expires: expiresAt });
}

export async function destroySession() {
  const c = await cookies();
  const v = c.get(SESSION_COOKIE)?.value;
  if (v) await db.delete(s.sessions).where(eq(s.sessions.id, await sha256(v)));
  c.delete(SESSION_COOKIE);
}

/** Current admin user, or null. Safe to call from server components, actions and route handlers. */
export async function getUser(): Promise<SessionUser | null> {
  const v = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!v) return null;
  const r = await db
    .select({ id: s.users.id, username: s.users.username, name: s.users.name, role: s.users.role, disabled: s.users.disabled, exp: s.sessions.expiresAt })
    .from(s.sessions).innerJoin(s.users, eq(s.users.id, s.sessions.userId))
    .where(eq(s.sessions.id, await sha256(v))).limit(1);
  const u = r[0];
  if (!u || u.disabled || +u.exp < Date.now()) return null;
  return { id: u.id, username: u.username, name: u.name, role: u.role };
}

/** For admin pages/actions: redirects to /admin/masuk when not signed in. */
export async function requireUser(role?: "owner"): Promise<SessionUser> {
  const u = await getUser();
  if (!u) redirect("/admin/masuk");
  if (role === "owner" && u.role !== "owner") redirect("/admin?error=khusus-pemilik");
  return u;
}

// ---------------- API tokens (MCP) ----------------
export const TOKEN_PREFIX = "madya_";

export async function createApiToken(userId: string, name: string, opts: { kind?: "personal" | "oauth"; clientId?: string; ttlSeconds?: number; withRefresh?: boolean } = {}) {
  const secret = TOKEN_PREFIX + randomToken(32);
  const refresh = opts.withRefresh ? TOKEN_PREFIX + "r_" + randomToken(32) : null;
  const id = crypto.randomUUID();
  await db.insert(s.apiTokens).values({
    id, userId, name: name.slice(0, 80), kind: opts.kind ?? "personal", clientId: opts.clientId ?? null,
    prefix: secret.slice(0, 12), tokenHash: await sha256(secret), refreshHash: refresh ? await sha256(refresh) : null,
    expiresAt: opts.ttlSeconds ? new Date(Date.now() + opts.ttlSeconds * 1000) : null,
  });
  return { id, token: secret, refreshToken: refresh };
}

/** Resolve a bearer token to its user (or null). Updates lastUsedAt. */
export async function userFromBearer(authorization: string | null): Promise<(SessionUser & { tokenId: string; tokenName: string; clientId: string | null }) | null> {
  const m = authorization?.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const hash = await sha256(m[1].trim());
  const r = await db
    .select({ tid: s.apiTokens.id, tname: s.apiTokens.name, clientId: s.apiTokens.clientId, exp: s.apiTokens.expiresAt, id: s.users.id, username: s.users.username, name: s.users.name, role: s.users.role, disabled: s.users.disabled })
    .from(s.apiTokens).innerJoin(s.users, eq(s.users.id, s.apiTokens.userId))
    .where(and(eq(s.apiTokens.tokenHash, hash), isNull(s.apiTokens.revokedAt))).limit(1);
  const t = r[0];
  if (!t || t.disabled || (t.exp && +t.exp < Date.now())) return null;
  db.update(s.apiTokens).set({ lastUsedAt: new Date() }).where(eq(s.apiTokens.id, t.tid)).catch(() => {});
  return { id: t.id, username: t.username, name: t.name, role: t.role, tokenId: t.tid, tokenName: t.tname, clientId: t.clientId };
}
