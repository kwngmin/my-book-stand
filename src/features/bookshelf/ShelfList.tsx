"use client";

import { Trash2 } from "lucide-react";
import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import { SourceNote } from "@/components/SourceNote";
import { StoreLinks } from "@/components/StoreLinks";
import { cn } from "@/lib/utils";
import { BookThumb } from "./BookThumb";
import styles from "./bookshelf.module.css";
import { StarRating } from "./StarRating";
import type { ShelfBook, ShelfYear } from "./types";

export interface ShelfListHandle {
  /** 책을 넣거나 빼기 직전에 부른다. 지금 보이는 줄의 자리를 적어 두었다가 새 자리까지 미끄러지게 한다 */
  capture: () => void;
  /** 키보드 초점을 받을 곳 — index 번째 줄(없으면 마지막 줄)의 빼기 버튼 */
  focusTarget: (index: number) => HTMLElement | null;
}

interface ShelfListProps {
  shelf: ShelfYear;
  demo: boolean;
  /** 새 연도를 기다리는 중 — 옛 목록을 흐리게 둔다 */
  waiting: boolean;
  /** 목록으로 바꿀 때 보이게 할 책(커버플로우에서 보던 책) */
  getRevealId: () => string | null;
  handle: Ref<ShelfListHandle>;
  onRate?: (book: ShelfBook, rating: number | null) => void;
  onRemove?: (book: ShelfBook) => void;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const formatDay = (date: string) => {
  const [, month, day] = date.split("-").map(Number);
  return `${month}월 ${day}일에 다 읽음`;
};

/** 목록 보기 */
export function ShelfList(props: ShelfListProps) {
  const { shelf, demo, waiting, getRevealId, handle, onRate, onRemove } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const captured = useRef<Map<string, number> | null>(null);
  const ids = shelf.books.map((book) => book.id).join();

  const rows = () => [...(scrollRef.current?.querySelectorAll<HTMLElement>("[data-row]") ?? [])];

  useImperativeHandle(handle, () => ({
    capture: () => {
      captured.current = new Map(rows().map((row) => [row.dataset.row!, row.getBoundingClientRect().top]));
    },
    focusTarget: (index) => {
      const row = rows()[index] ?? rows().at(-1);
      return row?.querySelector<HTMLElement>("[data-remove]") ?? scrollRef.current;
    },
  }));

  // 다른 연도는 맨 위에서 시작한다
  useLayoutEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [shelf.year]);

  // 커버플로우에서 넘어오면 보던 책이 보이는 곳에서 시작한다(이 화면이 나타날 때마다 돈다)
  useLayoutEffect(() => {
    const id = getRevealId();
    const scroller = scrollRef.current;
    const row = id && scroller?.querySelector<HTMLElement>(`[data-row="${id}"]`);
    if (row) scroller?.scrollTo({ top: row.offsetTop - scroller.clientHeight / 3 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 나타나는 순간에만 맞춘다
  }, []);

  useLayoutEffect(() => {
    const before = captured.current;
    captured.current = null;
    if (!before || reducedMotion()) return;
    const limit = window.innerHeight;
    // 자리를 한꺼번에 다 잰 뒤에 움직인다
    const moves = rows().map((row) => ({ row, top: row.getBoundingClientRect().top }));
    for (const { row, top } of moves) {
      if (top < -200 || top > limit) continue;
      const from = before.get(row.dataset.row!);
      if (from === undefined) {
        row.animate([{ opacity: 0, transform: "translateY(-16px)" }, {}], {
          duration: 260,
          easing: "ease-out",
        });
      } else if (Math.abs(from - top) > 0.5) {
        row.animate([{ transform: `translateY(${from - top}px)` }, {}], {
          duration: 280,
          easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
        });
      }
    }
  }, [ids]);

  return (
    <div
      ref={scrollRef}
      tabIndex={-1}
      aria-busy={waiting}
      className={cn(
        "absolute inset-0 overflow-y-auto overscroll-contain transition-opacity duration-150",
        waiting && "opacity-30",
      )}
    >
      <div key={shelf.year} className="mx-auto max-w-3xl animate-in px-4 pb-24 duration-200 fade-in-0">
        <ul>
          {shelf.books.map((book) => (
            <li key={book.id} data-row={book.id} className={cn(styles.listItem, "flex gap-4 border-b py-4")}>
              <a href={book.link} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden>
                <BookThumb book={book} className="w-14" sizes="56px" />
              </a>
              <div className="min-w-0 flex-1">
                <h2 className="line-clamp-2 leading-snug font-semibold">{book.title}</h2>
                <p className="line-clamp-1 text-[13px] text-muted-foreground">
                  {[book.author, book.publisher].filter(Boolean).join(" · ")}
                </p>
                {book.finishedOn && (
                  <p className="text-[13px] text-muted-foreground tabular-nums">
                    {formatDay(book.finishedOn)}
                  </p>
                )}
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
                  data-remove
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
