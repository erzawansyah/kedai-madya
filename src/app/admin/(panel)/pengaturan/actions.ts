"use server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { requireUser } from "@/lib/auth";
import { SETTINGS, type SettingKey } from "@/lib/content/registry";
import { reader, toState, goWith, fail } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";
import { SETTING_LABELS } from "./labels";

const idLocale = z.locales.id().localeError;

function collect(key: SettingKey, f: ReturnType<typeof reader>): Record<string, unknown> {
  switch (key) {
    case "site": return {
      name: f.str("name"), tagline: f.str("tagline"), description: f.str("description"), address: f.str("address"), district: f.str("district"),
      mapsUrl: f.str("mapsUrl"), routeUrl: f.str("routeUrl"), lat: f.num("lat"), lng: f.num("lng"),
      instagram: f.str("instagram").replace(/^@/, ""), whatsapp: f.str("whatsapp").replace(/\D/g, "").replace(/^0/, "62"), studioCredit: f.str("studioCredit"),
    };
    case "hours": return { open: f.str("open"), close: f.str("close"), days: f.str("days"),
      closedDays: [...new Set(f.all("closedDays").map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6).sort((a, b) => a - b),
      timezone: f.str("timezone") || "Asia/Jakarta", note: f.opt("note") };
    case "rating": return { score: f.num("score"), count: f.int("count"), source: f.str("source") || "Google" };
    case "links": return { katalogLama: f.opt("katalogLama"), remi: f.opt("remi"), shopee: f.opt("shopee") };
  }
}

export async function saveSetting(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("owner");
  const f = reader(fd);
  const key = f.str("key");
  try {
    if (!(key in SETTINGS)) fail("Pengaturan tidak dikenal.");
    const k = key as SettingKey;
    const res = SETTINGS[k].safeParse(collect(k, f), { error: idLocale });
    if (!res.success) {
      fail(res.error.issues.slice(0, 4).map((i) => {
        const field = String(i.path[0] ?? "");
        let msg = i.message;
        if (i.code === "invalid_format" && i.format === "url") msg = "harus berupa link lengkap (https://...)";
        else if (field === "whatsapp") msg = "8-15 angka, format 62…";
        else if (i.code === "invalid_type") msg = "wajib diisi dengan benar";
        else if (i.code === "invalid_format" && (field === "open" || field === "close")) msg = "format jam JJ:MM";
        return `${SETTING_LABELS[field] ?? field}: ${msg}`;
      }).join(" · "));
    }
    const value = res.data as Record<string, unknown>;
    const before = (await db.select().from(s.settings).where(eq(s.settings.key, k)).limit(1))[0];
    const now = new Date();
    await db.insert(s.settings).values({ key: k, value, updatedAt: now }).onConflictDoUpdate({ target: s.settings.key, set: { value, updatedAt: now } });
    await db.insert(s.revisions).values({ entity: "settings", entityId: k, op: before ? "update" : "create", before: (before?.value as Record<string, unknown>) ?? null, after: value, userId: user.id });
  } catch (e) { return toState(e); }
  goWith(`/admin/pengaturan#${key}`, "Pengaturan disimpan dan langsung tayang.");
}
