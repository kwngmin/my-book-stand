"use client";

import { Trash2 } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { SourceNote } from "@/components/SourceNote";
import { StoreLinks } from "@/components/StoreLinks";
import styles from "./bookshelf.module.css";
import { BookThumb } from "./BookThumb";
import { StarRating } from "./StarRating";
import type { ShelfBook, ShelfYear } from "./types";

interface ShelfListProps {
  shelf: ShelfYear;
  demo: boolean;
  onRate?: (book: ShelfBook, rating: number | null) => void;
  onRemove?: (book: ShelfBook) => void;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** 목록 보기. 책을 넣고 빼면 화면에 보이는 줄만 새 자리로 미끄러진다 */
export function ShelfList({ shelf, demo, onRate, onRemove }: ShelfListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const topsRef = useRef<{ year: number; tops: Map<string, number> }>({ year: shelf.year, tops: new Map() });
  const ids = shelf.books.map((book) => book.id).join();

  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const rows = [...scroller.querySelectorAll<HTMLElement>("[data-row]")];
    const tops = new Map(rows.map((row) => [row.dataset.row!, row.offsetTop]));
    const { year, tops: before } = topsRef.current;
    topsRef.current = { year: shelf.year, tops };
    if (year !== shelf.year || before.size === 0 || reducedMotion()) return;
    const viewTop = scroller.scrollTop - 120;
    const viewEnd = scroller.scrollTop + scroller.clientHeight + 120;
    for (const row of rows) {
      const top = tops.get(row.dataset.row!)!;
      if (top < viewTop || top > viewEnd) continue;
      const from = before.get(row.dataset.row!);
      if (from === undefined) {
        row.animate([{ opacity: 0, transform: "translateY(-16px)" }, {}], {
          duration: 260,
          easing: "ease-out",
        });
      } else if (from !== top) {
        row.animate([{ transform: `translateY(${from - top}px)` }, {}], {
          duration: 260,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        });
      }
    }
  }, [ids, shelf.year]);

  return (
    <div ref={scrollRef} className="absolute inset-0 overflow-y-auto overscroll-contain">
      <div key={shelf.year} className="mx-auto max-w-3xl animate-in px-4 pb-6 duration-200 fade-in-0">
        <ul>
          {shelf.books.map((book) => (
            <li key={book.id} data-row={book.id} className={`${styles.listItem} flex gap-4 border-b py-4`}>
              <a href={book.link} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden>
                <BookThumb book={book} className="w-14" />
              </a>
              <div className="min-w-0 flex-1">
                <h2 className="line-clamp-2 leading-snug font-semibold">{book.title}</h2>
                <p className="line-clamp-1 text-[13px] text-muted-foreground">
                  {[book.author, book.publisher].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <StarRating
                    compact
                    title={book.title}
                    value={book.rating}
                    onRate={onRate && ((rating) => onRate(book, rating))}
                  />
                  <StoreLinks title={book.title} yes24Url={book.link} aladinUrl={book.aladinUrl} />
                </div>
              </div>
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(book)}
                  aria-label={`${book.title} 책장에서 빼기`}
                  className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
        <SourceNote demo={demo} className="pt-4 text-center" />
      </div>
    </div>
  );
}
