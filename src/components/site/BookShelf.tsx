"use client";

import Link from "next/link";
import { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperType } from "swiper";
import { A11y, FreeMode, Keyboard } from "swiper/modules";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { AiImage } from "./AiBadge";
import "swiper/css";
import "swiper/css/free-mode";

export type ShelfBook = { id: string; title: string; authors: string; cover: string | null; coverAi: boolean; color: string | null };

/** Horizontal shelf of covers (Swiper free mode) with prev/next buttons. */
export function BookShelf({ books, extra }: { books: ShelfBook[]; extra?: React.ReactNode }) {
  const [sw, setSw] = useState<SwiperType | null>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const sync = (s: SwiperType) => setEdge({ start: s.isBeginning, end: s.isEnd });
  return (
    <>
      <div className="shelf">
        <Swiper
          className="books"
          modules={[FreeMode, Keyboard, A11y]}
          slidesPerView="auto"
          spaceBetween={22}
          freeMode={{ enabled: true, sticky: false }}
          keyboard={{ enabled: true, onlyInViewport: true }}
          a11y={{ prevSlideMessage: "Buku sebelumnya", nextSlideMessage: "Buku berikutnya" }}
          onSwiper={(s) => {
            setSw(s);
            sync(s);
          }}
          onSlideChange={sync}
          onProgress={sync}
        >
          {books.map((b) => (
            <SwiperSlide key={b.id} className="book">
              <Link href={`/rak-buku/${encodeURIComponent(b.id)}`} className="book-link">
                {b.cover ? (
                  <AiImage src={b.cover} alt={`Sampul buku ${b.title}`} ai={b.coverAi} small loading="lazy" width={170} height={255} />
                ) : (
                  <span className="book-ph" style={{ background: b.color ?? "#6d4527" }} aria-hidden="true">{b.title}</span>
                )}
                <b>{b.title}</b>
                {b.authors && <span>{b.authors}</span>}
              </Link>
            </SwiperSlide>
          ))}
        </Swiper>
      </div>
      <div className="swnav">
        <button type="button" aria-label="Buku sebelumnya" disabled={edge.start} onClick={() => sw?.slidePrev()}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <button type="button" aria-label="Buku berikutnya" disabled={edge.end} onClick={() => sw?.slideNext()}>
          <ArrowRight aria-hidden="true" />
        </button>
        {extra}
      </div>
    </>
  );
}
