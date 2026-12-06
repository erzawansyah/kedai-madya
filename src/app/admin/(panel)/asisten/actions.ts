"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { deleteThread } from "@/lib/agent/threads";

const Id = z.string().uuid();

/** Delete one of the signed-in user's assistant threads (drafts it created stay in /admin/perubahan). */
export async function deleteThreadAction(id: string): Promise<{ ok: boolean }> {
  const user = await requireUser();
  const parsed = Id.safeParse(id);
  if (!parsed.success) return { ok: false };
  await deleteThread(parsed.data, user.id);
  return { ok: true };
}
