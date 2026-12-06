import "server-only";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { CONTENT, type EntityKey } from "@/lib/content/registry";
import { ContentError, writeLive } from "@/lib/content/changesets";
import { fieldLabel } from "./labels";
import type { FormState } from "./types";

/* Server-side helpers for dashboard Server Actions: FormData parsing, friendly validation
 * (Indonesian messages with field labels) and error -> FormState mapping. */

/** An expected, user-facing failure. Its message is shown as is. */
export class FormFail extends Error {}
export function fail(msg: string): never { throw new FormFail(msg); }

const idLocale = z.locales.id().localeError;

function issueText(entity: string, iss: z.core.$ZodIssue) {
  const key = String(iss.path[0] ?? "");
  const label = key ? fieldLabel(entity, key) : "Data";
  let msg = iss.message;
  if (iss.code === "too_small" && iss.origin === "string" && Number(iss.minimum) <= 1) msg = "wajib diisi";
  else if (iss.code === "too_small" && iss.origin === "string") msg = `minimal ${iss.minimum} karakter`;
  else if (iss.code === "too_big" && iss.origin === "string") msg = `maksimal ${iss.maximum} karakter`;
  else if (iss.code === "too_small" && iss.origin === "number") msg = `minimal ${iss.minimum}`;
  else if (iss.code === "too_big" && iss.origin === "number") msg = `maksimal ${iss.maximum}`;
  else if (iss.code === "too_big" && iss.origin === "array") msg = `maksimal ${iss.maximum} baris`;
  else if (iss.code === "invalid_type") msg = "wajib diisi dengan benar";
  else if (iss.code === "invalid_format" && key === "slug") msg = "hanya huruf kecil, angka, dan tanda minus";
  else if (iss.code === "invalid_format" && iss.format === "url") msg = "harus berupa link lengkap (https://...)";
  else if (iss.code === "invalid_format" && key === "spineColor") msg = "format warna #RRGGBB";
  return `${label}: ${msg}`;
}

/** Validate data against the content registry with readable messages. Throws FormFail. */
export function checkEntity(entity: EntityKey, op: "create" | "update", data: Record<string, unknown>) {
  const sch = CONTENT[entity].input;
  const res = op === "create" ? sch.safeParse(data, { error: idLocale }) : sch.partial().safeParse(data, { error: idLocale });
  if (!res.success) fail(res.error.issues.slice(0, 4).map((i) => issueText(entity, i)).join(" · "));
}

/** Validate then write live (with a revision). */
export async function saveEntity(entity: EntityKey, op: "create" | "update" | "delete", userId: string, data: Record<string, unknown> = {}, id?: string) {
  if (op !== "delete") checkEntity(entity, op, data);
  return writeLive(entity, op, userId, data, id);
}

/** Map any thrown error to a FormState (rethrows Next.js redirects/notFound). */
export function toState(e: unknown): FormState {
  unstable_rethrow(e);
  if (e instanceof FormFail || e instanceof ContentError) return { error: e.message, at: Date.now() };
  const msg = e instanceof Error ? e.message : String(e);
  if (/UNIQUE constraint failed: \w+\.slug/i.test(msg)) return { error: "Slug itu sudah dipakai. Ganti dengan yang lain.", at: Date.now() };
  if (/UNIQUE constraint failed/i.test(msg)) return { error: "Data yang sama sudah ada.", at: Date.now() };
  if (/FOREIGN KEY/i.test(msg)) return { error: "Data terkait tidak ditemukan (mis. kategori sudah dihapus).", at: Date.now() };
  console.error("[admin action]", msg);
  return { error: msg.length < 160 ? msg : "Gagal menyimpan. Coba lagi sebentar lagi.", at: Date.now() };
}

export const okState = (msg: string): FormState => ({ ok: msg, at: Date.now() });

/** Redirect with a flash message (?ok= or ?err=) shown by <Flash>. */
export function goWith(path: string, msg: string, kind: "ok" | "err" = "ok"): never {
  const [base, hash] = path.split("#");
  redirect(`${base}${base.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}${hash ? "#" + hash : ""}`);
}

/** Typed FormData reader. Empty strings become null for optional fields. */
export function reader(fd: FormData) {
  const raw = (k: string) => { const v = fd.get(k); return typeof v === "string" ? v : ""; };
  const lines = (k: string) => raw(k).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  const toInt = (s: string) => { const c = s.replace(/[^\d-]/g, ""); return c && c !== "-" ? parseInt(c, 10) : null; };
  return {
    raw,
    str: (k: string) => raw(k).trim(),
    opt: (k: string) => raw(k).trim() || null,
    int: (k: string, d = 0) => toInt(raw(k)) ?? d,
    optInt: (k: string) => toInt(raw(k)),
    num: (k: string) => { const n = parseFloat(raw(k).replace(",", ".")); return Number.isFinite(n) ? n : NaN; },
    bool: (k: string) => { const v = raw(k); return fd.has(k) && v !== "0" && v !== "false"; },
    lines,
    csv: (k: string) => raw(k).split(/[,;\n]/).map((s) => s.trim()).filter(Boolean),
    pairs: (k: string) => lines(k).map((l) => { const i = l.indexOf("|"); return i < 0 ? { label: l, value: "" } : { label: l.slice(0, i).trim(), value: l.slice(i + 1).trim() }; }).filter((p) => p.label),
    all: (k: string) => fd.getAll(k).filter((v): v is string => typeof v === "string").map((s) => s.trim()),
    /** yyyy-mm-dd -> Date at UTC midnight (matches the seed), or null. */
    date: (k: string) => { const v = raw(k).trim(); if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null; const d = new Date(v + "T00:00:00Z"); return isNaN(+d) ? null : d; },
    files: (k: string) => fd.getAll(k).filter((f): f is File => typeof f === "object" && f !== null && "arrayBuffer" in f && (f as File).size > 0),
  };
}

/** Date -> yyyy-mm-dd for <input type="date">. */
export const dateInput = (d: Date | number | string | null | undefined) => {
  if (!d) return "";
  const x = new Date(d);
  return isNaN(+x) ? "" : x.toISOString().slice(0, 10);
};

export const slugify = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70);
