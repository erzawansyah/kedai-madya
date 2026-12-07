"use client";

import { useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperType } from "swiper";
import { A11y, FreeMode, Keyboard } from "swiper/modules";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BookCard, type CardBook } from "./books";
import "swiper/css";
import "swiper/css/free-mode";

export type ShelfBook = CardBook;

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
              <BookCard book={b} />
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
