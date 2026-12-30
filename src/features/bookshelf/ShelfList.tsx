"use client";

import {
  memo,
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { DeleteIcon, DragIcon } from "@/components/icons";
import { BookByline, BookTitle } from "@/features/books/PendingBook";
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { BookThumb } from "./BookThumb";
import styles from "./bookshelf.module.css";
import { keepPlace } from "./keep-place";
import { startRowDrag } from "./row-drag";
import { drawRows, eraseRows, fitRowHeights, warmRowHeights } from "./row-drawing";
import { StarRating } from "./StarRating";
import type { ShelfBook, ShelfYear } from "./types";

export interface ShelfListHandle {
  /** 책을 넣거나 빼거나 옮기기 직전에 부른다. 지금 보이는 줄의 자리를 적어 두었다가 새 자리까지 미끄러지게 한다 */
  capture: () => void;
  /** 키보드 초점을 받을 곳 — index 번째 줄(없으면 마지막 줄)의 빼기 버튼 */
  focusTarget: (index: number) => HTMLElement | null;
}

interface ShelfListProps {
  /** 목록 창이 열려 있는지. 닫히는 움직임 동안에는 아직 보이지만 false 다 */
  open: boolean;
  shelf: ShelfYear;
  /** 새 연도를 기다리는 중 — 옛 목록을 흐리게 둔다 */
  waiting: boolean;
  handle: Ref<ShelfListHandle>;
  scrollRef: RefObject<HTMLDivElement | null>;
  onRate: (book: ShelfBook, rating: number | null) => void;
  onRemove: (book: ShelfBook) => void;
  /** 새 순서의 id 전부 */
  onReorder: (order: string[]) => void;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const rowsIn = (scroller: HTMLElement | null) => [
  ...(scroller?.querySelectorAll<HTMLElement>("[data-row]") ?? []),
];

/** 한 연도의 목록. 순서를 바꾸고 평점을 주고 책을 뺀다 */
export function ShelfList(props: ShelfListProps) {
  const { open, shelf, waiting, handle, scrollRef, onReorder } = props;
  const t = useT();
  const { titleOf } = useBookTitle();
  const captured = useRef<Map<string, number> | null>(null);
  const cancelDrag = useRef<(() => void) | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const ids = shelf.books.map((book) => book.id).join();

  const rows = () => rowsIn(scrollRef.current);
  const capture = () => {
    captured.current = new Map(rows().map((row) => [row.dataset.row!, row.getBoundingClientRect().top]));
  };

  useImperativeHandle(handle, () => ({
    capture,
    focusTarget: (index) => {
      const row = rows()[index] ?? rows().at(-1);
      return row?.querySelector<HTMLElement>("[data-remove]") ?? scrollRef.current;
    },
  }));

  /** 목록이 드러나 있으면 줄을 그리기를 그만두는 함수 */
  const stopDrawing = useRef<(() => void) | null>(null);
  const draw = useEffectEvent(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    stopDrawing.current?.();
    const list = scroller.querySelector("ul");
    const stopKeeping = list && keepPlace(scroller, list, rows());
    const stopRows = drawRows(scroller, rows());
    stopDrawing.current = () => {
      stopRows();
      stopKeeping?.();
    };
  });
  const titles = shelf.books.map(titleOf).join("\n");
  const fit = useEffectEvent(() => fitRowHeights(rows(), titles.split("\n")));

  /** 맨 위에서 다시 시작한다. 메워 둔 여백(keep-place.ts)은 그리기를 그만둘 때 스크롤 자리로 바뀌므로 그 뒤에 옮긴다 */
  const startAtTop = useEffectEvent(() => {
    stopDrawing.current?.();
    scrollRef.current?.scrollTo({ top: 0 });
    draw();
  });

  // 열 때마다 맨 위에서 시작한다. 닫혀 있는 동안에는 크기가 없어 스크롤 자리를 고칠 수 없고, 브라우저는 앞서 보던 자리를
  // 기억했다가 되살린다. 창이 드러나 크기가 생긴 때, 화면에 그려지기 전에 불린다
  useLayoutEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const observer = new ResizeObserver(() => {
      if (scroller.clientHeight === 0) return;
      observer.disconnect();
      fit();
      startAtTop();
    });
    observer.observe(scroller);
    return () => {
      observer.disconnect();
      stopDrawing.current?.();
      stopDrawing.current = null;
      eraseRows(scroller, rowsIn(scroller));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 나타나는 순간에만 맞춘다
  }, []);

  // 이미 드러나 있을 때 — 닫히는 중에 다시 열거나 연도가 바뀌어도 맨 위에서 시작한다
  useLayoutEffect(() => {
    if (open && stopDrawing.current) startAtTop();
  }, [open, shelf.year]);

  useLayoutEffect(() => {
    const before = captured.current;
    captured.current = null;
    if (!before || reducedMotion()) return;
    const limit = window.innerHeight;
    // 자리를 한꺼번에 다 잰 뒤에 움직인다
    const moves = rowsIn(scrollRef.current).map((row) => ({ row, top: row.getBoundingClientRect().top }));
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
  }, [scrollRef, ids]);

  // 열려 있는 동안 새로 들어온 줄도 그린다
  useLayoutEffect(() => {
    if (!stopDrawing.current) return;
    fit();
    draw();
  }, [ids]);

  // 열려 있는 동안 제목이나 제목 글꼴이 오면 아직 그리지 않은 줄의 높이를 다시 맞춘다. 여는 순간의 것은 위에서 맞췄다
  useEffect(() => warmRowHeights(titles.split("\n"), stopDrawing.current !== null, () => fit()), [titles]);

  // 끄는 동안 목록이 바뀌거나 화면을 떠나면 그만둔다
  useEffect(() => () => cancelDrag.current?.(), [ids, waiting]);

  /** 다시 그려도 모든 줄의 자리는 이미 비켜난 그대로이고, 옮긴 줄만 제자리로 미끄러진다 */
  const move = (from: number, to: number, focus: HTMLElement) => {
    const order = shelf.books.map((book) => book.id);
    const [id] = order.splice(from, 1);
    order.splice(to, 0, id!);
    const list = rows();
    const row = list[from]!;
    capture();
    for (const each of list) each.style.transition = each.style.transform = "";
    row.dataset.lifted = "";
    flushSync(() => {
      setAnnouncement(
        t("list.moved", { title: titleOf(shelf.books[from]!), total: order.length, place: to + 1 }),
      );
      onReorder(order);
    });
    setTimeout(() => {
      if (row.dataset.dragging === undefined) delete row.dataset.lifted;
    }, 300);
    // 줄이 옮겨지면 브라우저가 초점을 놓친다
    focus.focus({ preventScroll: true });
    return row;
  };

  const grab = (index: number, event: PointerEvent<HTMLElement>) => {
    const scroller = scrollRef.current;
    if (!scroller || !event.isPrimary || event.button !== 0 || cancelDrag.current) return;
    const grip = event.currentTarget;
    cancelDrag.current = startRowDrag({
      scroller,
      rows: rows(),
      from: index,
      handle: grip,
      pointerId: event.pointerId,
      clientY: event.clientY,
      onDrop: (to) => void move(index, to, grip),
      onEnd: () => (cancelDrag.current = null),
    });
  };

  const nudge = (index: number, event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (step === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const to = index + step;
    if (cancelDrag.current || to < 0 || to >= shelf.books.length) return;
    move(index, to, event.currentTarget).scrollIntoView({ block: "nearest" });
  };

  // 줄마다 넘기는 함수가 그대로여야 한 줄이 바뀔 때 나머지 줄을 다시 그리지 않는다
  const latest = useRef({ ...props, grab, nudge });
  useLayoutEffect(() => {
    latest.current = { ...props, grab, nudge };
  });
  const rate = useCallback((book: ShelfBook, rating: number | null) => {
    latest.current.onRate(book, rating);
  }, []);
  const remove = useCallback((book: ShelfBook) => latest.current.onRemove(book), []);
  const onGrab = useCallback((index: number, event: PointerEvent<HTMLElement>) => {
    latest.current.grab(index, event);
  }, []);
  const onNudge = useCallback((index: number, event: KeyboardEvent<HTMLElement>) => {
    latest.current.nudge(index, event);
  }, []);

  return (
    <div className="relative isolate -mt-3 flex min-h-0 flex-1 flex-col overflow-hidden wide:rounded-b-xl">
      <div
        ref={scrollRef}
        tabIndex={-1}
        aria-busy={waiting}
        className={cn(
          "relative min-h-0 flex-1 scroll-pt-3 scroll-pb-(--list-end) overflow-y-auto pt-3 pb-(--list-end) overscroll-contain outline-none transition-opacity duration-150",
          waiting && "opacity-30",
        )}
      >
        <p className="sr-only" role="status">
          {announcement}
        </p>
        <p id="reorder-help" hidden>
          {t("list.reorderHelp")}
        </p>
        {shelf.books.length === 0 ? (
          <p className="grid h-full place-items-center text-muted-foreground">
            {t("list.empty", { year: shelf.year })}
          </p>
        ) : (
          <ul>
            {shelf.books.map((book, i) => (
              <Row
                key={book.id}
                book={book}
                index={i}
                onRate={rate}
                onRemove={remove}
                onGrab={onGrab}
                onNudge={onNudge}
              />
            ))}
          </ul>
        )}
      </div>
      <div aria-hidden className={styles.listEdge} />
      <div aria-hidden data-end className={styles.listEdge} />
    </div>
  );
}

interface RowProps {
  book: ShelfBook;
  index: number;
  onRate: (book: ShelfBook, rating: number | null) => void;
  onRemove: (book: ShelfBook) => void;
  onGrab: (index: number, event: PointerEvent<HTMLElement>) => void;
  onNudge: (index: number, event: KeyboardEvent<HTMLElement>) => void;
}

const Row = memo(function Row({ book, index, onRate, onRemove, onGrab, onNudge }: RowProps) {
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  const title = titleOf(book);
  return (
    <li
      data-row={book.id}
      className={cn(
        styles.listItem,
        "flex gap-3 border-b px-4 py-4 max-[372px]:gap-1.5 max-[372px]:px-2 max-[300px]:gap-1",
      )}
    >
      <button
        type="button"
        data-grip
        aria-label={t("list.reorder", { title, place: index + 1 })}
        aria-describedby="reorder-help"
        onPointerDown={(event) => onGrab(index, event)}
        onKeyDown={(event) => onNudge(index, event)}
        className={cn(
          styles.grip,
          "touch-target -mr-2 -ml-3 max-[372px]:mx-0 grid h-21 self-center w-(--icon-button) shrink-0 place-items-center rounded-md text-muted-foreground hover:text-foreground",
        )}
      >
        <DragIcon />
      </button>
      {/* 예스24 약관: 책 정보가 보이는 곳에는 그 책의 상품 페이지로 가는 링크를 둔다 */}
      <a
        href={book.link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${title} — ${t("store.view", { store: t("store.yes24") })}`}
        className="h-fit rounded-[3px]"
      >
        <span aria-hidden>
          <BookThumb book={book} className="w-14 max-[300px]:w-12" sizes="56px" />
        </span>
      </a>
      <div className="min-w-0 flex-1">
        <h3
          lang={langOf(book)}
          className={cn("line-clamp-2 text-base leading-snug font-semibold wrap-anywhere", titleFont(title))}
        >
          <BookTitle book={book} />
        </h3>
        <p lang="ko" className="line-clamp-1 text-[13px] text-muted-foreground">
          <BookByline book={book}>{[book.author, book.publisher].filter(Boolean).join(" · ")}</BookByline>
        </p>
        {/* 휴지통을 누르는 자리(48px)와 8px 넘게 띄운다 */}
        <div className="mt-1 max-[372px]:mr-[6px] max-[300px]:mr-[8px]">
          <StarRating compact title={title} value={book.rating} onRate={(rating) => onRate(book, rating)} />
        </div>
      </div>
      <button
        type="button"
        data-remove
        onClick={() => onRemove(book)}
        aria-label={t("remove.button", { title })}
        className="touch-target -mr-3 grid self-center size-(--icon-button) max-[372px]:mx-0 shrink-0 place-items-center rounded-full state-circle text-muted-foreground hover:text-foreground"
      >
        <DeleteIcon />
      </button>
    </li>
  );
});
