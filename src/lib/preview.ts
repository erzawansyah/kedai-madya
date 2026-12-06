import "server-only";
import { cookies } from "next/headers";
import { getUser } from "./auth";

export const PREVIEW_COOKIE = "madya_preview";

/**
 * Changeset id to overlay on public pages, or null. Only honoured for a signed-in admin,
 * so a leaked cookie never shows drafts to the public. Call once per page and pass the
 * result as `cs` to the read functions in "@/lib/content/read".
 */
export async function getPreviewChangeset(): Promise<string | null> {
  const v = (await cookies()).get(PREVIEW_COOKIE)?.value;
  if (!v) return null;
  return (await getUser()) ? v : null;
}
