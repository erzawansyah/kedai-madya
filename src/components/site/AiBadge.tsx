/* eslint-disable @next/next/no-img-element */
import type { ImgHTMLAttributes } from "react";

export const AI_LABEL = "Ilustrasi AI";
export const AI_TITLE = "Gambar ini ilustrasi buatan AI (Gemini), bukan foto Kedai Madya";

/** The "Ilustrasi AI" label (content rule: every public AI image carries it). Place it in a positioned box. */
export function AiBadge({ ai, small = false }: { ai: boolean | null | undefined; small?: boolean }) {
  if (!ai) return null;
  return (
    <b className={small ? "aitag sm" : "aitag"} title={AI_TITLE}>
      {AI_LABEL}
    </b>
  );
}

type AiImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  src: string;
  alt: string;
  /** media.aiGenerated */
  ai: boolean | null | undefined;
  small?: boolean;
  boxClassName?: string;
};

/** An <img> inside a positioned box that shows the AI badge when the media is an AI illustration. */
export function AiImage({ ai, small, boxClassName, alt, ...img }: AiImageProps) {
  return (
    <span className={boxClassName ? `aibox ${boxClassName}` : "aibox"}>
      <img alt={alt} {...img} />
      <AiBadge ai={ai} small={small} />
    </span>
  );
}
