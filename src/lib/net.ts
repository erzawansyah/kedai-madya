import "server-only";
import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";

/**
 * Outbound fetch for user/agent-supplied URLs (image downloads, OAuth client metadata).
 * - https only, on every hop (redirects are followed manually, max 3)
 * - every hop's hostname is resolved and rejected if ANY address is non-public
 * - body is streamed with a hard byte cap
 * - callers get one generic error; details are logged server-side
 * Residual risk: DNS can change between our lookup and fetch's own lookup (rebinding). Acceptable
 * here because only signed-in editors / token holders reach these paths and responses must be images/JSON.
 */

const blocked = new BlockList();
for (const [net, prefix] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const)
  blocked.addSubnet(net, prefix, "ipv4");
for (const [net, prefix] of [["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96], ["2001:db8::", 32]] as const)
  blocked.addSubnet(net, prefix, "ipv6");

export function isPublicIp(ip: string): boolean {
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return isPublicIp(mapped[1]);
  const v = isIP(ip);
  if (!v) return false;
  return !blocked.check(ip, v === 4 ? "ipv4" : "ipv6");
}

export class UnsafeUrlError extends Error {}

export async function assertPublicHttpsUrl(raw: string | URL): Promise<URL> {
  const u = new URL(raw);
  if (u.protocol !== "https:") throw new UnsafeUrlError("Hanya URL https yang diizinkan");
  if (u.username || u.password) throw new UnsafeUrlError("URL tidak diizinkan");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true, verbatim: true }).catch(() => []);
  if (!addrs.length || addrs.some((a) => !isPublicIp(a.address))) throw new UnsafeUrlError("Host tidak diizinkan");
  return u;
}

/** Fetch a public https URL safely and return the body bytes (capped) plus content type. */
export async function safeFetch(raw: string, opts: { maxBytes: number; accept?: string; timeoutMs?: number }): Promise<{ bytes: Uint8Array; contentType: string; url: string }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 20_000);
  try {
    let url = await assertPublicHttpsUrl(raw);
    for (let hop = 0; hop <= 3; hop++) {
      const res = await fetch(url, { redirect: "manual", signal: ctrl.signal, headers: { "User-Agent": "KedaiMadyaCMS/1.0", ...(opts.accept ? { Accept: opts.accept } : {}) } });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        url = await assertPublicHttpsUrl(new URL(res.headers.get("location")!, url));
        continue;
      }
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      if (Number(res.headers.get("content-length") ?? 0) > opts.maxBytes) throw new Error("too large");
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > opts.maxBytes) { ctrl.abort(); throw new Error("too large"); }
        chunks.push(value);
      }
      const bytes = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) { bytes.set(c, off); off += c.byteLength; }
      return { bytes, contentType: res.headers.get("content-type") ?? "", url: url.toString() };
    }
    throw new Error("too many redirects");
  } catch (e) {
    if (e instanceof UnsafeUrlError) throw e;
    console.warn("[safeFetch]", raw.slice(0, 200), (e as Error).message);
    throw new UnsafeUrlError("Gagal mengunduh dari URL itu");
  } finally {
    clearTimeout(timer);
  }
}
