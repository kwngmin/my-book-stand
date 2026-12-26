"use client";

import { usePathname, useSearchParams } from "next/navigation";
import {
  Activity,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { flushSync } from "react-dom";
import { AppBar } from "@/components/AppBar";
import { AddIcon, ExportIcon, ListIcon, ProgressIcon, ShareIcon } from "@/components/icons";
import { sharePage } from "@/components/share";
import { Toast } from "@/components/Toast";
import tools from "@/components/toolbar.module.css";
import { YearRail } from "@/components/YearRail";
import { Button } from "@/components/ui/button";
import { ProfileMenu, type MenuViewer } from "@/features/account/ProfileMenu";
import { AddBookDialog } from "@/features/book-search/AddBookDialog";
import { sortByIds } from "@/lib/repository/library";
import { cn } from "@/lib/utils";
import { rateBook, removeBook, reorderBooks } from "./actions";
import { AddYearDialog } from "./AddYearDialog";
import styles from "./bookshelf.module.css";
import { CoverFlow, type CoverFlowHandle } from "./CoverFlow";
import { Library } from "./Library";
import { imageAt } from "./sharp-image";
import { fitStage } from "./shelf-geometry";
import { MemoDialog, type MemoTarget } from "./MemoDialog";
import { RemoveBookDialog } from "./RemoveBookDialog";
import type { ShelfListHandle } from "./ShelfList";
import { ShelfListDialog } from "./ShelfListDialog";
import type { LibraryBook, ShelfBook, ShelfYear } from "./types";
import { useElementSize } from "./use-element-size";
import { useShelfYear } from "./use-shelf-year";
import { useToast } from "./use-toast";

/** 주소의 view 값. list 는 커버플로우 위에 목록 창이 열린 상태다 */
type ShelfView = "flow" | "list" | "library";

interface StandScreenProps {
  shelfId: string;
  years: number[];
  currentYear: number;
  initial: ShelfYear;
  initialView: ShelfView;
  /** 본인 책장인지. 남의 책장은 고칠 수 없다 */
  isOwner: boolean;
  /** 보는 사람의 책장 주소. 로그인하지 않았으면 null */
  viewerHref: string | null;
  /** 보는 사람 자신. 책장 주인의 이름은 내보내지 않는다 */
  viewer: MenuViewer | null;
  demo: boolean;
}

/** 선반의 두께(px) */
const PLANK = 6;
/** 이보다 낮으면(px) 옆에 둔 책 이름을 한 줄로 줄인다 */
const SHORT = 225;

const barButton =
  "grid size-(--icon-button) place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground";

export function StandScreen(props: StandScreenProps) {
  const { shelfId, currentYear, isOwner, viewerHref, viewer, demo } = props;
  // 홈과 라이브러리는 주소의 view 로 나뉜다(툴바 · 뒤로 가기). 순위에 가 있는 동안에는 보던 것을 붙든다
  const isHere = usePathname() === `/s/${shelfId}`;
  const askedLibrary = useSearchParams().get("view") === "library";
  const [inLibrary, setInLibrary] = useState(props.initialView === "library");
  if (isHere && askedLibrary !== inLibrary) setInLibrary(askedLibrary);
  const [listing, setListing] = useState(props.initialView === "list");
  /** 책을 꽂을 연도. 창을 연 순간에 정하고, 그 뒤로 화면의 연도가 바뀌어도 그대로다 */
  const [adding, setAdding] = useState({ open: false, year: props.initial.year });
  const [addingYear, setAddingYear] = useState(false);
  const [removing, setRemoving] = useState<ShelfBook | null>(null);
  const [noting, setNoting] = useState<MemoTarget | null>(null);
  const { toast, notify } = useToast();
  const stageRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<CoverFlowHandle>(null);
  const listRef = useRef<ShelfListHandle>(null);
  const listButtonRef = useRef<HTMLButtonElement>(null);
  const measured = useElementSize(stageRef);
  const size = measured && { width: measured.width, height: measured.height - PLANK };
  const stage = size && fitStage(size.width, size.height);
  const { shelf, years, selected, focus, waiting, select, open, prepare, edit, refresh, accept, openAdded } =
    useShelfYear({
      shelfId,
      years: props.years,
      initial: props.initial,
      flow: flowRef,
      isFlowVisible: () => !inLibrary,
      onError: notify,
    });

  const showList = (open: boolean) => {
    setListing(open);
    const url = new URL(window.location.href);
    url.searchParams.set("view", open ? "list" : "flow");
    window.history.replaceState(null, "", url);
  };

  /** 라이브러리에서 책을 골라 홈으로 갈 때. 누른 버튼이 사라지므로 초점을 책장으로 옮긴다 */
  const focusShelf = useRef(false);
  useLayoutEffect(() => {
    if (!inLibrary && focusShelf.current) flowRef.current?.focusTarget()?.focus({ preventScroll: true });
    focusShelf.current = false;
  }, [inLibrary]);

  const openFromLibrary = async (book: LibraryBook) => {
    if (!(await open(book.year, book.id))) return;
    const url = new URL(window.location.href);
    // 기다리는 사이에 다른 화면으로 갔으면 데려오지 않는다
    if (url.pathname !== `/s/${shelfId}` || url.searchParams.get("view") !== "library") return;
    url.searchParams.delete("view");
    focusShelf.current = true;
    startTransition(() => window.history.pushState(null, "", url));
  };

  // 뒤로 · 앞으로 가면 주소에 남은 연도로 맞춘다
  const followAddress = useRef(() => {});
  useLayoutEffect(() => {
    followAddress.current = () => {
      if (window.location.pathname !== `/s/${shelfId}`) return;
      const year = Number(new URLSearchParams(window.location.search).get("year")) || props.initial.year;
      if (years.includes(year)) void select(year);
    };
  });
  const revisited = useRef(false);
  useEffect(() => {
    const follow = () => followAddress.current();
    if (revisited.current) follow(); // 순위에 갔다가 돌아왔다
    revisited.current = true;
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, []);

  const rate = async (book: ShelfBook, rating: number | null) => {
    const { year } = shelf;
    const apply = (value: number | null) =>
      edit(year, (books) => books.map((b) => (b.id === book.id ? { ...b, rating: value } : b)));
    const before = book.rating;
    apply(rating);
    const result = await rateBook({ entryId: book.id, rating }).catch(() => null);
    if (!result?.ok) {
      apply(before);
      notify(result?.message ?? "평점을 저장하지 못했습니다");
      void refresh(year);
    }
  };

  /** 목록 창에서만 뺀다 */
  const remove = async (book: ShelfBook) => {
    const { year } = shelf;
    const saving = removeBook({ entryId: book.id }).catch(() => null);
    const index = shelf.books.findIndex((b) => b.id === book.id);
    listRef.current?.capture();
    // 확인 창이 닫히며 초점을 옮길 때 다음 줄이 이미 제자리에 있게 한다
    flushSync(() => edit(year, (books) => books.filter((b) => b.id !== book.id)));
    const result = await saving;
    if (!result?.ok) {
      // 지우지 못한 책은 있던 자리에 다시 꽂는다
      listRef.current?.capture();
      edit(year, (books) => (books.some((b) => b.id === book.id) ? books : books.toSpliced(index, 0, book)));
      notify(result?.message ?? "책을 빼지 못했습니다");
      void refresh(year);
    }
  };

  /** 연도마다, 저장된 순서와 아직 보내지 않은 마지막 순서. 보내는 동안 또 옮기면 끝난 뒤에 한 번만 더 보낸다 */
  const ordering = useRef(new Map<number, { saved: string[]; next: string[] | null }>());
  const reorder = async (order: string[]) => {
    const { year } = shelf;
    const apply = (ids: string[]) =>
      edit(year, (books) => {
        const sorted = sortByIds(books, ids);
        return sorted.every((book, i) => book === books[i]) ? books : sorted;
      });
    const saved = shelf.books.map((book) => book.id);
    apply(order);
    const running = ordering.current.get(year);
    if (running) {
      running.next = order;
      return;
    }
    const queue = { saved, next: order as string[] | null };
    ordering.current.set(year, queue);
    while (queue.next) {
      const sent = queue.next;
      queue.next = null;
      const result = await reorderBooks({ year, order: sent }).catch(() => null);
      if (result?.ok) queue.saved = result.order;
      if (queue.next) continue; // 그사이 또 옮겼다. 마지막 순서를 보낸 뒤에 맞춘다
      if (!result?.ok) {
        listRef.current?.capture();
        notify(result?.message ?? "순서를 저장하지 못했습니다");
      }
      apply(queue.saved);
      // 다른 기기에서 책을 넣거나 뺐으면 책장을 다시 받는다
      if (!result?.ok || result.order.join() !== sent.join()) void refresh(year);
    }
    ordering.current.delete(year);
  };

  /** 책을 빼면 누른 버튼도 사라진다. 닫히는 확인 창이 초점을 다음 줄로 옮긴다 */
  const removedIndex = useRef<number | null>(null);
  const focusAfterRemoval = () => {
    const index = removedIndex.current;
    removedIndex.current = null;
    if (index === null) return true;
    return listRef.current?.focusTarget(index) ?? true;
  };

  const openMemo = useCallback(
    (id: string) => {
      const book = shelf.books.find((b) => b.id === id);
      if (book) setNoting({ year: shelf.year, book });
    },
    [shelf],
  );

  const openAdding = () => setAdding({ open: true, year: selected });

  const count = shelf.books.length;
  const editing = isOwner ? { onRate: rate } : {};

  // 처음 펼칠 표지는 화면을 그릴 코드가 오기 전에 받기 시작한다
  const firstCover = props.initialView !== "library" ? props.initial.books[0]?.coverUrl : null;
  const firstSharp = firstCover && imageAt(firstCover, "XL");

  return (
    <>
      {firstCover && (
        <link rel="preload" as="image" href={firstCover} referrerPolicy="no-referrer" fetchPriority="high" />
      )}
      {firstSharp && (
        <link
          rel="preload"
          as="image"
          href={firstSharp}
          media="(min-resolution: 1.5dppx)"
          referrerPolicy="no-referrer"
          fetchPriority="high"
        />
      )}
      <AppBar>
        <ProfileMenu
          viewer={viewer}
          myShelfHref={isOwner ? null : viewerHref}
          rankHref={`/rank?from=${shelfId}`}
        />
      </AppBar>

      <main className={styles.screen}>
        <div className={cn(styles.bar, "justify-end")}>
          {!inLibrary && (
            <button
              ref={listButtonRef}
              type="button"
              aria-label="목록보기"
              aria-haspopup="dialog"
              title="목록보기"
              onClick={() => showList(true)}
              className={cn(barButton, "mr-auto")}
            >
              <ListIcon />
            </button>
          )}
          {isOwner && (
            <button
              type="button"
              aria-label="내보내기"
              title="내보내기"
              onClick={() => notify("내보내기는 준비 중입니다")}
              className={barButton}
            >
              <ExportIcon />
            </button>
          )}
          <button
            type="button"
            aria-label="공유하기"
            title="공유하기"
            onClick={() => void sharePage(notify)}
            className={barButton}
          >
            <ShareIcon />
          </button>
        </div>
        <h1 className="sr-only">{isOwner ? "내 책장" : "공개 책장"}</h1>
        <p className="sr-only" aria-live="polite">
          {inLibrary ? "라이브러리" : `${shelf.year}년 ${count}권`}
        </p>
        <div
          ref={stageRef}
          className={cn(styles.stage, styles.pane)}
          data-hidden={inLibrary ? "" : undefined}
          data-side={stage?.side ? "" : undefined}
          data-short={size && size.height < SHORT ? "" : undefined}
          style={
            {
              "--plank": `${PLANK}px`,
              "--below": `${stage?.below ?? 0}px`,
              // 한쪽 위에 버튼이 놓이는 너비. 가운데의 책 이름이 비켜난다
              "--bar-side": isOwner ? "calc(var(--icon-button) * 2 + 4px)" : "calc(var(--icon-button) + 4px)",
            } as CSSProperties
          }
        >
          {size ? (
            <CoverFlow
              shelf={shelf}
              size={size}
              visible={!inLibrary && !listing}
              focus={focus}
              handle={flowRef}
              onPick={isOwner ? openMemo : undefined}
              {...editing}
            />
          ) : (
            <div className={styles.plank} />
          )}
          {count === 0 && !waiting && (
            <div className="absolute inset-0 grid animate-in place-content-center justify-items-center gap-4 px-6 text-center duration-300 fade-in-0">
              <p className="text-lg font-bold">{shelf.year}년 책장이 비어 있습니다</p>
              {isOwner && (
                <Button className="h-12 px-5" onClick={openAdding}>
                  <AddIcon className="size-5" />첫 책 꽂기
                </Button>
              )}
            </div>
          )}
        </div>
        <YearRail
          years={years}
          selected={selected}
          hidden={inLibrary}
          onSelect={(year) => void select(year)}
          onIntent={prepare}
          onAddYear={isOwner ? () => setAddingYear(true) : undefined}
        />

        <Activity mode={inLibrary ? "visible" : "hidden"}>
          <div className="absolute inset-0 animate-in duration-200 fade-in-0">
            <Library
              shelfId={shelfId}
              onIntent={(book) => {
                prepare(book.year);
                if (book.coverUrl) flowRef.current?.preload(book.id, book.coverUrl);
              }}
              onOpen={(book) => void openFromLibrary(book)}
            />
          </div>
        </Activity>

        {waiting && (
          <p
            role="status"
            className="absolute inset-x-0 top-1/2 mx-auto flex w-fit items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm"
          >
            <ProgressIcon className="size-5 animate-spin" />
            {selected}년 책장을 불러오는 중
          </p>
        )}
        {/* 목록 창이 열려 있으면 그 안에 띄운다 */}
        <Toast text={listing ? "" : toast} className="bottom-[calc(var(--home-bottom)+12px)]" />
        {isOwner && (
          <button
            type="button"
            aria-label="책 꽂기"
            title="책 꽂기"
            className={tools.fab}
            data-hidden={inLibrary ? "" : undefined}
            onClick={openAdding}
          >
            <AddIcon />
          </button>
        )}
      </main>

      <ShelfListDialog
        open={listing}
        onOpenChange={showList}
        opener={listButtonRef}
        demo={demo}
        toast={listing ? toast : ""}
        shelf={shelf}
        waiting={waiting}
        getRevealId={() => flowRef.current?.currentId() ?? null}
        handle={listRef}
        onRemove={isOwner ? setRemoving : undefined}
        onReorder={isOwner ? (order) => void reorder(order) : undefined}
        {...editing}
      >
        {isOwner && (
          <RemoveBookDialog
            book={removing}
            onClose={() => setRemoving(null)}
            onConfirm={(book) => {
              removedIndex.current = shelf.books.indexOf(book);
              void remove(book);
            }}
            finalFocus={focusAfterRemoval}
          />
        )}
      </ShelfListDialog>

      {isOwner && (
        <>
          <AddBookDialog
            open={adding.open}
            onOpenChange={(open) => setAdding((prev) => ({ ...prev, open }))}
            year={adding.year}
            demo={demo}
            onAdded={({ entryIds, skipped, shelf: next }) => {
              accept(next, entryIds[0]!);
              if (skipped > 0) notify(`${entryIds.length}권을 꽂고 ${skipped}권은 건너뛰었습니다`);
            }}
          />
          <MemoDialog
            target={noting}
            demo={demo}
            onClose={() => setNoting(null)}
            onSaved={({ year, book }, memo) =>
              edit(year, (books) => books.map((b) => (b.id === book.id ? { ...b, memo } : b)))
            }
          />
          <AddYearDialog
            open={addingYear}
            onOpenChange={setAddingYear}
            years={years}
            currentYear={currentYear}
            onAdded={(next) => void openAdded(next)}
          />
        </>
      )}
    </>
  );
}
