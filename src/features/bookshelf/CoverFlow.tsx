"use client";

import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import { NextIcon, PreviousIcon } from "@/components/icons";
import { StoreLinks } from "@/components/StoreLinks";
import { BookByline, BookTitle } from "@/features/books/PendingBook";
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { Book, bookElementId, type BookFaces } from "./Book";
import styles from "./bookshelf.module.css";
import type { RestingCover } from "./memo-opening";
import { ShelfController } from "./shelf-controller";
import { buildGeometry, fitStage, LINKS_GAP, META_GAP, raise, stand } from "./shelf-geometry";
import { StarRating } from "./StarRating";
import type { ShelfBook, ShelfFocus, ShelfYear } from "./types";
import type { StageSize } from "./use-element-size";
import { useTitleLines } from "./use-title-lines";

/** 부모가 책장의 움직임을 기다리거나 부탁할 때 쓰는 손잡이 */
export interface CoverFlowHandle {
  /** 지금 책들을 치운다. 다 치워지면 끝난다 */
  hide: (direction: number) => Promise<void>;
  show: () => void;
  /** 가려져 있는 동안 이 책으로 옮겨 둔다 */
  reveal: (id: string) => void;
  /** 이 책까지 책장을 민다 */
  goTo: (id: string) => void;
  /** 옆의 책으로 넘긴다 */
  step: (by: 1 | -1) => void;
  /** 곧 펼칠 책의 표지를 미리 받는다 */
  preload: (id: string, coverUrl: string) => void;
  /** 지금 보이는 책들의 그림을 받아 해독해 둔다 */
  prepareImages: () => Promise<void>;
  /** 움직임이 멎을 때까지 기다린다 */
  whenIdle: () => Promise<void>;
  /** 펼친 책의 표지와 그 자리. 펼쳐져 있지 않으면 null */
  coverOf: (id: string) => RestingCover | null;
  /** 책 위로 메모가 떠 있는 동안 책장에 그림을 끼우지 않는다 */
  holdImages: (held: boolean) => void;
  /** 키보드 초점을 받을 책장 */
  focusTarget: () => HTMLElement | null;
}

/** 책장을 다른 무대에 세운다(소개 화면). 움직임은 그대로이고 크기와 생김새만 부르는 쪽이 정한다 */
export interface FlowScene {
  /** 1mm 를 몇 px 로 그릴지 */
  scale: number;
  /** 펼친 책이 올라서는 높이(px). height 는 책의 높이 */
  liftOf: (height: number) => number;
  facesOf: (book: ShelfBook) => BookFaces | undefined;
  /** 책장 위의 책 이름과 화살표 대신 둘 것 */
  label: (label: FlowLabel) => ReactNode;
}
export interface FlowLabel {
  /** 펼친 책. 떠나는 동안에는 마지막에 펼쳤던 책 */
  book: ShelfBook | undefined;
  /** 멈춰 서서 펼쳐져 있는지 */
  settled: boolean;
  atStart: boolean;
  atEnd: boolean;
  /** 옆의 책으로 넘긴다 */
  step: (by: 1 | -1) => void;
}

interface CoverFlowProps {
  shelf: ShelfYear;
  size: StageSize;
  /** 내 서재나 목록 창에 가려지지 않고 보이는 중인지. 가려진 동안에는 큰 이미지를 받지 않는다 */
  visible: boolean;
  /** 목록을 바꾸면서 가운데로 데려올 책 */
  focus: ShelfFocus | null;
  handle: Ref<CoverFlowHandle>;
  /** scene 은 이름표를 직접 그리므로 넘기지 않는다 */
  onRate?: (book: ShelfBook, rating: number | null) => void;
  /** 펼친 책을 눌렀다. 없으면 눌러도 아무 일이 없다(소개 화면) */
  onPick?: (id: string) => void;
  /** 바뀌면 책의 면도 다시 그린다. 같은 것을 넘긴다 */
  scene?: FlowScene;
}

const ARROWS = [
  { step: -1, label: "shelf.previous", side: styles.arrowLeft, Icon: PreviousIcon },
  { step: 1, label: "shelf.next", side: styles.arrowRight, Icon: NextIcon },
] as const;

export function CoverFlow({ shelf, size, visible, focus, handle, onRate, onPick, scene }: CoverFlowProps) {
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  const { books, year } = shelf;
  const stage = fitStage(size.width, size.height, size.railed, size.underHead);
  const { scale, maxHeight, maxWidth, corner, side } = stage;
  const covers = books.map((book) => book.coverUrl);
  const titles = books.map(titleOf);
  const lines = useTitleLines(titles, stage.caption.title, stage.titleWidth);
  const geometry = scene
    ? stand(buildGeometry(books, scene.scale), scene.liftOf)
    : raise(buildGeometry(books, scale, maxHeight, maxWidth, corner), stage, lines);

  const [controller] = useState(() => new ShelfController(geometry));
  const view = useSyncExternalStore(controller.subscribe, controller.getView, controller.getView);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  // 가려진 채로 열리면 큰 표지를 받지 않도록 가장 먼저 알린다
  useLayoutEffect(() => controller.setVisible(visible), [controller, visible]);

  useLayoutEffect(() => controller.setOnPick(onPick), [controller, onPick]);

  // 책 목록 · 크기가 바뀌면 화면에 그려지기 전에 움직임에도 알린다(바뀐 것이 없으면 아무 일도 하지 않는다)
  useLayoutEffect(() =>
    controller.setShelf({
      year,
      geometry,
      halfView: size.width / 2,
      covers,
      titles,
      focusId: focus?.id ?? null,
      dropFocus: focus?.isNew ?? false,
    }),
  );

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    return scroller && track ? controller.attach(scroller, track) : undefined;
  }, [controller]);

  // 새로 그려진 책을 제자리에 놓는다
  useLayoutEffect(() => controller.paint());

  useImperativeHandle(
    handle,
    () => ({
      hide: (direction) => controller.hideRow(direction),
      show: () => controller.showRow(),
      reveal: (id) => controller.reveal(id),
      goTo: (id) => controller.goTo(id),
      step: (by) => controller.stepBy(by),
      preload: (id, url) => controller.preload(id, url),
      prepareImages: () => controller.prepareImages(),
      whenIdle: () => controller.whenIdle(),
      coverOf: (id) => controller.restingCover(id),
      holdImages: (held) => controller.holdImages(held),
      focusTarget: () => scrollerRef.current,
    }),
    [controller],
  );

  const indexOf = (id: string | null) => (id === null ? -1 : books.findIndex((book) => book.id === id));
  const active = books[indexOf(view.activeId)];
  const cursorIndex = indexOf(view.cursorId);
  const { first } = view.window;
  const end = Math.min(view.window.end, books.length);
  const cursorShown = cursorIndex >= first && cursorIndex < end;

  // 사라지는 동안에도 마지막 책 이름을 그대로 둔다
  const [lastActive, setLastActive] = useState(active);
  if (active && active !== lastActive) setLastActive(active);
  const caption = active ?? books[indexOf(lastActive?.id ?? null)];
  // 다른 책으로 떠나는 순간 책 이름과 버튼이 먼저 사라지고, 새 책의 자리에서 다시 드러난다
  const settled = active && view.activeId === view.cursorId ? "" : undefined;
  const titleLines = caption ? lines[books.indexOf(caption)]! : 1;

  const flow = (
    <div
      ref={scrollerRef}
      data-slide="half"
      className={styles.scroller}
      role="listbox"
      tabIndex={0}
      aria-label={t(onPick ? "shelf.flowWithMemo" : "shelf.flow", { year, count: books.length })}
      data-memo={onPick && ""}
      aria-orientation="horizontal"
      aria-activedescendant={cursorShown ? bookElementId(books[cursorIndex]!.id) : undefined}
      onKeyDown={controller.onKeyDown}
      onClick={controller.onClick}
    >
      <div ref={trackRef} className={styles.track} role="presentation">
        {books.slice(first, end).map((book, k) => {
          const i = first + k;
          return (
            <Book
              key={book.id}
              book={book}
              index={i}
              total={books.length}
              selected={i === cursorIndex}
              thickness={geometry.thicknesses[i]!}
              coverWidth={geometry.coverWidths[i]!}
              height={geometry.heights[i]!}
              controller={controller}
              faces={scene?.facesOf(book)}
            />
          );
        })}
      </div>
    </div>
  );
  if (scene) {
    const [atStart, atEnd] = [cursorIndex === 0, cursorIndex === books.length - 1];
    return (
      <>
        {flow}
        {scene.label({
          book: caption,
          settled: settled === "",
          atStart,
          atEnd,
          step: (by) => controller.stepBy(by),
        })}
      </>
    );
  }
  return (
    <>
      {flow}
      <div data-slide="full" className={cn(styles.fade, styles.fadeLeft)} />
      <div className={cn(styles.fade, styles.fadeRight)} />
      <div
        data-slide="half"
        className={styles.caption}
        data-on={settled}
        style={
          {
            top: stage.captionTop,
            paddingInline: side ? undefined : stage.captionInset,
            "--title": `${stage.caption.title}px`,
            "--title-line": `${stage.caption.titleLine}px`,
            "--meta": `${stage.caption.meta}px`,
            "--meta-line": `${stage.caption.metaLine}px`,
            "--meta-gap": `${META_GAP}px`,
            "--star": `${stage.caption.star}px`,
            "--star-hit": `${stage.caption.starHit}px`,
          } as CSSProperties
        }
      >
        {caption && (
          <>
            <h2
              lang={langOf(caption)}
              className={cn(
                styles.captionTitle,
                titleFont(titleOf(caption)),
                "line-clamp-2 max-w-[672px] font-bold text-balance",
              )}
              // 책은 이 줄 수에 맞춰 올라선다
              style={
                side
                  ? undefined
                  : {
                      maxWidth: stage.titleWidth,
                      height: titleLines * stage.caption.titleLine,
                      WebkitLineClamp: titleLines,
                    }
              }
            >
              <BookTitle book={caption} />
            </h2>
            <p
              lang="ko"
              className={cn(styles.captionMeta, "line-clamp-1 max-w-[672px] text-muted-foreground")}
            >
              <BookByline book={caption}>
                {[caption.author, caption.publisher].filter(Boolean).join(" · ")}
              </BookByline>
            </p>
            <div className="max-w-full" style={{ marginTop: stage.caption.starGap }}>
              <StarRating
                key={caption.id}
                title={titleOf(caption)}
                value={caption.rating}
                onRate={(rating) => onRate?.(caption, rating)}
              />
            </div>
            <StoreLinks
              title={titleOf(caption)}
              yes24Url={caption.link}
              aladinUrl={caption.aladinUrl}
              className="flex-nowrap gap-2"
              style={{ height: stage.caption.links, marginTop: LINKS_GAP }}
            />
          </>
        )}
      </div>
      {books.length > 0 &&
        ARROWS.map(({ step, label, side, Icon }) => {
          const atEnd = cursorIndex === (step < 0 ? 0 : books.length - 1);
          return (
            <button
              key={label}
              type="button"
              data-slide={step < 0 ? "full" : undefined}
              aria-label={t(label)}
              // disabled 로 끄면 끝에 닿는 순간 키보드 초점이 사라진다
              aria-disabled={atEnd}
              onClick={() => !atEnd && controller.stepBy(step)}
              className={cn(styles.arrow, side)}
              style={{ ["--arrow-bottom" as string]: `calc(var(--ground) + ${stage.arrow}px)` }}
            >
              <Icon />
            </button>
          );
        })}
    </>
  );
}
