"use server";
import { requireUser } from "@/lib/auth";
import { reader, saveEntity, toState, goWith } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";

export async function saveReview(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  try {
    const data = {
      author: f.str("author"), rating: f.int("rating", 5), text: f.str("text"), dateLabel: f.str("dateLabel"),
      source: f.str("source") || "Ulasan Google", sort: f.int("sort"),
    };
    await saveEntity("review", id ? "update" : "create", user.id, data, id || undefined);
  } catch (e) { return toState(e); }
  goWith("/admin/ulasan", id ? "Ulasan disimpan." : "Ulasan ditambahkan.");
}

export async function deleteReview(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  if (id) await saveEntity("review", "delete", user.id, {}, id);
  goWith("/admin/ulasan", "Ulasan dihapus.");
}
