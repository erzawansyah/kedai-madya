import type { Settings } from "@/lib/content/registry";

/** Shared formatting helpers for the public site (safe for server and client components). */

export const rupiah = (n: number) => "Rp" + n.toLocaleString("id-ID");

/** "08:00" -> "08.00" (Indonesian clock notation). */
export const clock = (hhmm: string) => hhmm.replace(":", ".");

const TZ_LABEL: Record<string, string> = { "Asia/Jakarta": "WIB", "Asia/Pontianak": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" };
export const tzLabel = (tz: string) => TZ_LABEL[tz] ?? tz;

/** e.g. "Tiap hari 08.00–22.00 WIB" */
export const hoursLine = (h: Settings["hours"]) => `${h.days} ${clock(h.open)}–${clock(h.close)} ${tzLabel(h.timezone)}`;

/** "6285124324436" -> "0851-2432-4436" */
export function waDisplay(wa: string) {
  const local = wa.startsWith("62") ? "0" + wa.slice(2) : wa;
  return [local.slice(0, 4), local.slice(4, 8), local.slice(8)].filter(Boolean).join("-");
}

export const waLink = (wa: string, text?: string) => `https://wa.me/${wa}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const WA_HELLO = "Halo Kedai Madya, mau tanya dulu dong.";

/** "5" -> "5,0" */
export const score = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const stars = (n: number) => "★".repeat(Math.max(0, Math.min(5, Math.round(n))));

export const siteUrl = () => (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export const instagramUrl = (handle: string) => `https://www.instagram.com/${handle.replace(/^@/, "")}/`;
export const threadsUrl = (handle: string) => `https://www.threads.com/@${handle.replace(/^@/, "")}`;
