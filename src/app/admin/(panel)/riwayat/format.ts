import { CONTENT, isEntity } from "@/lib/content/registry";
import { ADMIN_PATH } from "@/components/admin/labels";

/** Readable name for a revision entity (content entities, settings, media, users). */
export function entityName(entity: string) {
  if (isEntity(entity)) return CONTENT[entity].label.toLowerCase();
  if (entity === "settings") return "pengaturan";
  if (entity === "media") return "media";
  if (entity === "user") return "pengguna";
  return entity;
}

type Rev = { entity: string; entityId: string; op: string; before: Record<string, unknown> | null; after: Record<string, unknown> | null };

/** Best title + dashboard link for a revision row. */
export function revisionLink(r: Rev): { label: string; href: string } | null {
  const row = r.after ?? r.before ?? {};
  const name = String(row.title ?? row.name ?? row.author ?? row.caption ?? row.alt ?? row.username ?? r.entityId).slice(0, 80);
  if (isEntity(r.entity)) {
    const base = ADMIN_PATH[r.entity];
    const detail = ["product", "post", "event", "review", "book"].includes(r.entity) && r.op !== "delete";
    return { label: name, href: detail ? `${base}/${r.entityId}` : base };
  }
  if (r.entity === "media") return { label: name || "media", href: r.op === "delete" ? "/admin/media" : `/admin/media/${r.entityId}` };
  if (r.entity === "settings") return { label: r.entityId, href: "/admin/pengaturan" };
  if (r.entity === "user") return { label: name, href: "/admin/pengguna" };
  return null;
}
