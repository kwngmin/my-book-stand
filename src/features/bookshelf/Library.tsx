"use client";

import { startTransition, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { GaveUp } from "@/components/Loading";
import { tuckBar } from "@/components/tuck-bar";
import { Button } from "@/components/ui/button";
import { BookByline, BookTitle } from "@/features/books/PendingBook";
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { BookThumb } from "./BookThumb";
import styles from "./bookshelf.module.css";
import { LibrarySkeleton } from "./LibrarySkeleton";
import { keptLibrary, loadLibrary, watchLibrary } from "./library-memory";
import { librarySort, sortLibrary, type LibrarySort } from "./library-sort";
import { SortPicker } from "./SortPicker";
import type { LibraryBook } from "./types";

const PENDING_RETRY_MS = 3000;
const PENDING_RETRIES = 12;
/** 표지의 너비. bookshelf.module.css 의 --cover 와 같다 */
const COVER_SIZES = "(min-width: 640px) and (min-height: 481px) clamp(96px, 32.5px + 5.3vw, 240px), 44px";
/** 한 번에 그리는 수. 책이 아주 많아도 여는 순간이 밀리지 않는다 */
const PAGE = 40;

interface LibraryProps {
  shelfId: string;
  /** 책을 꽂을 때마다 바뀐다. 보고 있던 목록을 다시 받는다 */
  version: number;
  /** 모든 해의 권수. 기다리는 동안 이만큼의 줄을 그린다 */
  total: number;
  /** 누르기 직전 — 그 책의 표지와 연도를 미리 받게 한다 */
  onIntent: (book: LibraryBook) => void;
  onOpen: (book: LibraryBook) => void;
}

/**
 * 연도 구분 없이 모든 책. 예스24 상품 링크는 행을 누르면 펼쳐지는 책장의 책에 있다(출처 문구는 화면의 공통 틀에).
 * 화면에 나타날 때마다 새로 물어보고, 그동안은 전에 받은 목록(library-memory.ts)을 보여 준다
 */
export function Library({ shelfId, version, total, onIntent, onOpen }: LibraryProps) {
  const t = useT();
  const [books, setBooks] = useState<LibraryBook[] | null>(null);
  const mounted = useRef(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [gaveUp, setGaveUp] = useState(false);
  /** 목록에 적용한 정렬. 고른 정렬은 시트나 메뉴가 다 닫힌 뒤에 여기로 온다 */
  const [order, setOrder] = useState(librarySort.get);
  const settle = useCallback((sort: LibrarySort) => startTransition(() => setOrder(sort)), []);
  const scrollRef = useRef<HTMLDivElement>(null);

  // 정렬이 바뀐 목록은 맨 위부터 보여 준다. 다른 화면에 다녀왔을 때는 보던 자리를 지킨다
  const shownOrder = useRef(order);
  useLayoutEffect(() => {
    if (shownOrder.current === order) return;
    shownOrder.current = order;
    scrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [order]);

  useLayoutEffect(() => tuckBar(scrollRef.current!), []);

  // 가려져 있는 동안 고친 것도 드러나기 전에 들어와 있어야 한다. 그래서 그리기 직전(layout)에 맞춘다
  useLayoutEffect(() => {
    const read = () => setBooks(keptLibrary(shelfId));
    // 처음에는 책장과 한꺼번에 그리지 않고 다음 프레임으로 나눈다. 그 사이의 스켈레톤은 200ms 뒤에야 보이므로 나오지 않는다
    if (mounted.current) read();
    else startTransition(read);
    mounted.current = true;
    return watchLibrary(() => startTransition(read));
  }, [shelfId]);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left = PENDING_RETRIES;
    const load = async () => {
      const next = await loadLibrary(shelfId).catch(() => null);
      if (!live) return;
      setFailed(next === null);
      if (next === null) return;
      const pending = next.some((book) => book.status === "pending");
      if (pending && left-- > 0) timer = setTimeout(load, PENDING_RETRY_MS);
      else setGaveUp(pending);
    };
    void load();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [shelfId, version, attempt]);

  return (
    <>
      <div data-bar data-cover="under" className={styles.bar}>
        {/* 제목은 연도 버튼과 같은 자리라 StandScreen.tsx 에 있다 */}
        <div className="ml-auto">{books && books.length > 0 && <SortPicker onSettle={settle} />}</div>
      </div>
      <div
        ref={scrollRef}
        data-library
        data-tucks
        tabIndex={-1}
        aria-busy={books === null && !failed}
        className={`${styles.underBar} overflow-y-auto overscroll-contain`}
      >
        <div data-slide="flow" className="px-4 pb-8">
          {books === null && !failed && (
            <>
              <p role="status" className="sr-only">
                {t("library.loading")}
              </p>
              <LibrarySkeleton rows={total} />
            </>
          )}
          {books === null && failed && (
            <div role="alert" data-flow className="mx-auto grid w-fit justify-items-center gap-3 py-24">
              <p>{t("library.failed")}</p>
              <Button variant="outline" onClick={() => setAttempt((n) => n + 1)}>
                {t("common.retry")}
              </Button>
            </div>
          )}
          {books?.length === 0 && (
            <p data-flow className="mx-auto w-fit py-24 text-center text-muted-foreground">
              {t("library.empty")}
            </p>
          )}
          {books && books.length > 0 && (
            // 정렬이 바뀌면 처음 몇 줄만 있는 새 목록으로 갈아 끼운다. 천 줄을 옮기지 않는다
            <div className="animate-in duration-200 fade-in-0">
              <GaveUp value={gaveUp}>
                <LibraryList
                  key={order}
                  books={sortLibrary(books, order)}
                  onIntent={onIntent}
                  onOpen={onOpen}
                />
              </GaveUp>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

interface LibraryListProps extends Pick<LibraryProps, "onIntent" | "onOpen"> {
  books: readonly LibraryBook[];
}

/** 끝에 다가갈 때마다 조금씩 더 그린다 */
function LibraryList({ books, onIntent, onOpen }: LibraryListProps) {
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  const [limit, setLimit] = useState(PAGE);
  const moreRef = useRef<HTMLLIElement>(null);
  // 부르는 쪽이 다시 그려져도 줄은 다시 그리지 않는다. 천 줄이면 프레임이 밀린다
  const acts = useRef({ onIntent, onOpen });
  useLayoutEffect(() => {
    acts.current = { onIntent, onOpen };
  }, [onIntent, onOpen]);

  const more = books.length > limit;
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
    <ul aria-label={t("library.all")} className={cn("takes-spare", styles.library)}>
      {books.slice(0, limit).map((book) => (
        <li key={book.id} data-flow className={styles.libraryItem}>
          <button
            type="button"
            data-library-book
            onClick={() => acts.current.onOpen(book)}
            onPointerDown={() => acts.current.onIntent(book)}
            onPointerEnter={(event) => event.pointerType === "mouse" && acts.current.onIntent(book)}
            className={cn(
              styles.libraryRow,
              "flex w-full items-center gap-3 rounded-md py-2 text-left -outline-offset-2 state-layer",
            )}
          >
            {/* 표지가 없으면 제목을 그리므로 낭독기가 두 번 읽지 않게 한다 */}
            <span aria-hidden className="shrink-0">
              <BookThumb book={book} className={styles.libraryCover} sizes={COVER_SIZES} large />
            </span>
            <span className="min-w-0">
              <span
                lang={langOf(book)}
                className={cn(
                  styles.libraryTitle,
                  styles.libraryTitleSize,
                  "text-base font-medium",
                  titleFont(titleOf(book)),
                )}
              >
                <BookTitle book={book} />
              </span>
              <span
                lang="ko"
                className={cn(styles.libraryBylineSize, "block truncate text-sm text-muted-foreground")}
              >
                <BookByline book={book}>
                  {[book.author, book.publisher].filter(Boolean).join(" · ")}
                </BookByline>
              </span>
              <span
                data-years
                className={cn(
                  styles.libraryYearsSize,
                  "block text-[13px] leading-[18px] text-faint tabular-nums",
                )}
              >
                {/* 낭독기는 샵 대신 글로 읽는다 */}
                <span aria-hidden>{book.years.map((year) => `#${year}`).join(" ")}</span>
                <span className="sr-only">
                  {t("library.years", {
                    years: book.years.map((year) => t("year.value", { year })).join(t("library.yearJoin")),
                  })}
                </span>
              </span>
            </span>
          </button>
        </li>
      ))}
      {more && <li ref={moreRef} aria-hidden className="h-px" />}
    </ul>
  );
}
