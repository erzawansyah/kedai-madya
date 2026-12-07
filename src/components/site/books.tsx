/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { AiBadge } from "./AiBadge";

/** What a book card needs. Shared by the catalogue grid, the shelf swiper and "Masih serumpun". */
export type CardBook = {
  id: string;
  title: string;
  authors: string[];
  cover: string | null;
  /** cover is an AI illustration */
  coverAi: boolean;
  color: string | null;
  onShelf: boolean;
};

/** "A, B" for one or two authors, "A dkk." for more; the full list stays on the book page. */
export function authorsShort(authors: string[]) {
  return authors.length <= 2 ? authors.join(", ") : `${authors[0]} dkk.`;
}

export const bookHref = (id: string) => `/rak-buku/${encodeURIComponent(id)}`;

/**
 * A 2:3 cover frame. Covers in the catalogue are phone photos of the real books (often tilted, with
 * a hand or table around them, some landscape), so the image is shown whole (contain) over a blurred,
 * darkened copy of itself instead of being cropped. Every frame is the same size, whatever the photo.
 */
export function BookCover({ book, size = "card", eager = false }: { book: Pick<CardBook, "title" | "cover" | "coverAi" | "color">; size?: "card" | "large"; eager?: boolean }) {
  if (!book.cover) {
    return (
      <span className={`bcover ph bc-${size}`} style={{ background: book.color ?? "#6d4527" }} aria-hidden="true">
        <span>{book.title}</span>
      </span>
    );
  }
  return (
    <span className={`bcover bc-${size}`} style={{ "--cover": `url("${book.cover}")` } as React.CSSProperties}>
      <img src={book.cover} alt="" loading={eager ? "eager" : "lazy"} decoding="async" width={400} height={600} />
      <AiBadge ai={book.coverAi} small />
    </span>
  );
}

/** Cover, title (two lines max) and authors (shortened). The whole card is one link. */
export function BookCard({ book }: { book: CardBook }) {
  const by = authorsShort(book.authors);
  return (
    <Link href={bookHref(book.id)} className="bcard" title={book.authors.length > 2 ? `${book.title} · ${book.authors.join(", ")}` : undefined}>
      <BookCover book={book} />
      <span className="bcard-text">
        <b>{book.title}</b>
        {by && <span>{by}</span>}
        {!book.onShelf && <em>Sedang tidak di rak</em>}
      </span>
    </Link>
  );
}
