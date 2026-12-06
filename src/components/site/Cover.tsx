/* eslint-disable @next/next/no-img-element */
import type { MediaInfo } from "@/lib/content/read";
import { AiBadge } from "./AiBadge";

export const AI_NOTE = "Ilustrasi dibuat dengan AI (Gemini), bukan foto Kedai Madya.";

/** Image wrapper that always labels AI illustrations ("Ilustrasi AI"). */
export function Cover({ media, alt, lazy = true }: { media: MediaInfo | undefined; alt?: string; lazy?: boolean }) {
  if (!media) return null;
  return (
    <span className="cov">
      <img src={media.url} alt={alt ?? media.alt} loading={lazy ? "lazy" : undefined} width={media.width ?? undefined} height={media.height ?? undefined} />
      <AiBadge ai={media.aiGenerated} />
    </span>
  );
}
