"use server";
import { requireUser } from "@/lib/auth";
import { reader, saveEntity, toState, goWith } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";

export async function savePost(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  let newId = id;
  try {
    const data = {
      title: f.str("title"), slug: f.str("slug"), excerpt: f.str("excerpt"), body: f.raw("body").trim(), dateLabel: f.str("dateLabel"),
      publishedAt: f.date("publishedAt"), coverId: f.all("coverId").find(Boolean) ?? null, headerPhotoId: f.all("headerPhotoId").find(Boolean) ?? null,
      source: f.opt("source"), published: f.bool("published"), featured: f.bool("featured"),
    };
    newId = await saveEntity("post", id ? "update" : "create", user.id, data, id || undefined);
  } catch (e) { return toState(e); }
  goWith(`/admin/blog/${newId}`, id ? "Artikel disimpan." : "Artikel dibuat.");
}

export async function deletePost(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  if (id) await saveEntity("post", "delete", user.id, {}, id);
  goWith("/admin/blog", "Artikel dihapus.");
}
