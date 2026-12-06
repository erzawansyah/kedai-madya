"use client";

import { useState } from "react";
import { AiImage } from "./AiBadge";

export type GalleryImage = { url: string; alt: string; ai: boolean };

/** Product photo with thumbnail buttons that swap the main image. */
export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [i, setI] = useState(0);
  if (!images.length) return <div className="gal"><div className="main" role="img" aria-label={name} /></div>;
  const cur = images[i] ?? images[0];
  return (
    <div className="gal">
      <AiImage className="main" src={cur.url} alt={cur.alt || name} ai={cur.ai} />
      {images.length > 1 && (
        <div className="thumbs">
          {images.map((im, k) => (
            <button key={im.url + k} type="button" aria-pressed={k === i} aria-label={`Foto ${k + 1}`} onClick={() => setI(k)}>
              <AiImage src={im.url} alt="" loading="lazy" ai={im.ai} small boxClassName="fill" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
