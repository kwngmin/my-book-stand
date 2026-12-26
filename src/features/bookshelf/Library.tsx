"use client";

import { startTransition, useEffect, useRef, useState } from "react";
import { ProgressIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { BookThumb } from "./BookThumb";
import styles from "./bookshelf.module.css";
import { fetchLibrary } from "./shelf-client";
import type { LibraryBook } from "./types";

const PENDING_RETRY_MS = 3000;
const PENDING_RETRIES = 12;
/** 한 번에 그리는 수. 책이 아주 많아도 여는 순간이 밀리지 않는다 */
const PAGE = 40;

interface LibraryProps {
  shelfId: string;
  /** 책을 꽂을 때마다 바뀐다. 보고 있던 목록을 다시 받는다 */
  version: number;
  /** 누르기 직전 — 그 책의 표지와 연도를 미리 받게 한다 */
  onIntent: (book: LibraryBook) => void;
  onOpen: (book: LibraryBook) => void;
}

/** 연도 구분 없이 모든 책. 화면에 나타날 때마다 새로 물어보고, 그동안은 전에 받은 목록을 보여 준다 */
export function Library({ shelfId, version, onIntent, onOpen }: LibraryProps) {
  const [books, setBooks] = useState<LibraryBook[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(PAGE);
  const moreRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left = PENDING_RETRIES;
    const load = async () => {
      const next = await fetchLibrary(shelfId).catch(() => null);
      if (!live) return;
      setFailed(next === null);
      if (next === null) return;
      startTransition(() => setBooks(next));
      if (next.some((book) => book.status === "pending") && left-- > 0) {
        timer = setTimeout(load, PENDING_RETRY_MS);
      }
    };
    void load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [shelfId, version, attempt]);

  const more = books !== null && books.length > limit;
  useEffect(() => {
    const end = moreRef.current;
    if (!more || !end) return;
    const observer = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && startTransition(() => setLimit((n) => n + PAGE)),
      { root: end.closest("[data-library]"), rootMargin: "1200px" },
    );
    observer.observe(end);
    return () => observer.disconnect();
  }, [more, limit]);

  return (
    <>
      <h2 className={`${styles.bar} pl-4! text-lg font-bold`}>라이브러리</h2>
      <div
        data-library
        tabIndex={-1}
        aria-busy={books === null && !failed}
        className={`${styles.underBar} overflow-y-auto overscroll-contain`}
      >
        <div className="mx-auto max-w-4xl px-4 pb-8">
          {books === null && !failed && (
            <p role="status" className="grid place-items-center py-24">
              <ProgressIcon className="size-5 animate-spin" />
              <span className="sr-only">라이브러리를 불러오는 중</span>
            </p>
          )}
          {books === null && failed && (
            <div role="alert" className="grid justify-items-center gap-3 py-24">
              <p>라이브러리를 불러오지 못했습니다</p>
              <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
                다시 시도
              </Button>
            </div>
          )}
          {books?.length === 0 && (
            <p className="py-24 text-center text-muted-foreground">아직 꽂은 책이 없습니다</p>
          )}
          {books && books.length > 0 && (
            <ul aria-label="모든 책" className="md:grid md:grid-cols-2 md:gap-x-8">
              {books.slice(0, limit).map((book) => (
                <li key={book.id} className={`${styles.libraryItem} flex items-center border-b`}>
                  <button
                    type="button"
                    data-library-book
                    onClick={() => onOpen(book)}
                    onPointerDown={() => onIntent(book)}
                    onPointerEnter={(event) => event.pointerType === "mouse" && onIntent(book)}
                    className="flex min-w-0 flex-1 items-center gap-3 rounded-md py-2 text-left -outline-offset-2 hover:bg-accent/50"
                  >
                    {/* 표지가 없으면 제목을 그리므로 낭독기가 두 번 읽지 않게 한다 */}
                    <span aria-hidden className="shrink-0">
                      <BookThumb book={book} className="w-8" sizes="32px" />
                    </span>
                    <span className="min-w-0">
                      <span className={cn("block truncate text-[15px] font-medium", titleFont(book.title))}>
                        {book.title}
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">{book.author}</span>
                    </span>
                  </button>
                  <a
                    href={book.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${book.title} — 예스24에서 보기(새 창)`}
                    className="shrink-0 rounded-md px-2 py-3 text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                  >
                    예스24
                  </a>
                </li>
              ))}
              {more && <li ref={moreRef} aria-hidden className="h-px" />}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
