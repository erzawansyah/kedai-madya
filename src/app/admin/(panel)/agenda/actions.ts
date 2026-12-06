"use server";
import { requireUser } from "@/lib/auth";
import { reader, saveEntity, toState, goWith } from "@/components/admin/kit";
import type { FormState } from "@/components/admin/types";

export async function saveEvent(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const f = reader(fd);
  const id = f.str("id");
  try {
    const data = {
      title: f.str("title"), dateLabel: f.str("dateLabel"), startsAt: f.date("startsAt"), description: f.str("description"),
      posterId: f.all("posterId").find(Boolean) ?? null, published: f.bool("published"),
    };
    await saveEntity("event", id ? "update" : "create", user.id, data, id || undefined);
  } catch (e) { return toState(e); }
  goWith("/admin/agenda", id ? "Agenda disimpan." : "Agenda ditambahkan.");
}

export async function deleteEvent(fd: FormData) {
  const user = await requireUser();
  const id = reader(fd).str("id");
  if (id) await saveEntity("event", "delete", user.id, {}, id);
  goWith("/admin/agenda", "Agenda dihapus.");
}
