/* eslint-disable @next/next/no-img-element */
"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { AI_LABEL, AiBadge, AiImage } from "./AiBadge";

export type GalleryPhoto = { id: string; url: string; alt: string; width: number | null; height: number | null; ai: boolean };

/** Masonry grid; each photo opens a native <dialog> lightbox with prev/next and arrow keys. */
export function GalleryLightbox({ photos }: { photos: GalleryPhoto[] }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const go = (k: number) => setI((k + photos.length) % photos.length);
  const cur = photos[i];

  return (
    <>
      <div className="masonry">
        {photos.map((p, k) => (
          <button
            key={p.id}
            type="button"
            aria-label={`Perbesar foto: ${p.alt}`}
            onClick={() => {
              setI(k);
              dlg.current?.showModal();
            }}
          >
            <span className="cov">
              <img src={p.url} alt={p.alt} loading="lazy" width={p.width ?? undefined} height={p.height ?? undefined} />
              <AiBadge ai={p.ai} />
            </span>
          </button>
        ))}
      </div>
      <dialog
        className="lb"
        ref={dlg}
        aria-label="Foto"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") go(i - 1);
          if (e.key === "ArrowRight") go(i + 1);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dlg.current?.close();
        }}
      >
        {cur && (
          <>
            <AiImage src={cur.url} alt={cur.alt} ai={cur.ai} />
            <p>
              {cur.ai && <b>{AI_LABEL} · </b>}
              {cur.alt}
            </p>
          </>
        )}
        <div className="bar">
          <button type="button" aria-label="Foto sebelumnya" onClick={() => go(i - 1)}><ArrowLeft aria-hidden="true" /></button>
          <button type="button" onClick={() => dlg.current?.close()}><X aria-hidden="true" /> Tutup</button>
          <button type="button" aria-label="Foto berikutnya" onClick={() => go(i + 1)}><ArrowRight aria-hidden="true" /></button>
        </div>
      </dialog>
    </>
  );
}
