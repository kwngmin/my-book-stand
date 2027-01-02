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
import { noteChanged } from "@/components/fresh-screens";
import { EarlyPress } from "@/components/EarlyPress";
import { AddBookIcon, ListIcon } from "@/components/icons";
import { GaveUp, LoadingIndicator } from "@/components/Loading";
import { endSplash } from "@/components/entry";
import { TitledYears } from "@/components/TitledYears";
import { Toast } from "@/components/Toast";
import { YearSelect } from "@/components/YearSelect";
import { Button } from "@/components/ui/button";
import { useAddBooks } from "@/features/book-search/add-books";
import { noteRemoved } from "@/features/ranking/adding";
import { RatingHint, type RatingHintHandle } from "@/features/rating-hint/RatingHint";
import { useT } from "@/i18n/client";
import { sortByIds } from "@/lib/repository/library";
import { cn } from "@/lib/utils";
import { rateBook, removeBook, reorderBooks, type AddedBooks } from "./actions";
import { barButton, barTitle } from "./bar-button";
import styles from "./bookshelf.module.css";
import { CoverFlow, type CoverFlowHandle } from "./CoverFlow";
import { Library } from "./Library";
import { syncRating, whileSaving } from "./library-memory";
import { MIN_YEAR, openYears } from "./limits";
import { imageAt } from "./sharp-image";
import { shelfIndicator } from "./ShelfLoading";
import { fitStage } from "./shelf-geometry";
import { MemoDialog, type MemoTarget } from "./MemoDialog";
import { MemoRehearsal, useMemoRehearsal } from "./MemoRehearsal";
import { RemoveBookDialog } from "./RemoveBookDialog";
import type { ShelfListHandle } from "./ShelfList";
import { ShelfListDialog } from "./ShelfListDialog";
import { renew, saveYear } from "./shelf-saves";
import type { LibraryBook, ShelfBook, ShelfYear } from "./types";
import { useElementSize } from "./use-element-size";
import { useShelfYear } from "./use-shelf-year";
import { useToast } from "./use-toast";

/** 주소의 view 값. list 는 커버플로우 위에 목록 창이 열린 상태다 */
type ShelfView = "flow" | "list" | "library";

interface StandScreenProps {
  shelfId: string;
  /** 책장에 있는 연도와 권수 */
  years: number[];
  counts: Record<number, number>;
  currentYear: number;
  initial: ShelfYear;
  initialView: ShelfView;
  demo: boolean;
}

/** 선반의 두께(px) */
const PLANK = 6;

export function StandScreen(props: StandScreenProps) {
  const t = useT();
  const { shelfId, currentYear, demo } = props;
  // 홈과 내 서재는 주소의 view 로 나뉜다(내비게이션 · 뒤로 가기). 순위에 가 있는 동안에는 보던 것을 붙든다
  const isHere = usePathname() === `/s/${shelfId}`;
  const askedLibrary = useSearchParams().get("view") === "library";
  const [inLibrary, setInLibrary] = useState(props.initialView === "library");
  if (isHere && askedLibrary !== inLibrary) setInLibrary(askedLibrary);
  const [listing, setListing] = useState(props.initialView === "list");
  const [removing, setRemoving] = useState<ShelfBook | null>(null);
  const [noting, setNoting] = useState<MemoTarget | null>(null);
  const { toast, notify } = useToast();
  const stageRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<CoverFlowHandle>(null);
  const listRef = useRef<ShelfListHandle>(null);
  const hintRef = useRef<RatingHintHandle>(null);
  const listButtonRef = useRef<HTMLButtonElement>(null);
  const measured = useElementSize(stageRef);
  const size = measured && {
    width: measured.width,
    height: measured.height - PLANK,
    railed: measured.left > 0,
  };
  const stage = size && fitStage(size.width, size.height, size.railed);
  const {
    shelf,
    years,
    counts,
    selected,
    focus,
    waiting,
    gaveUp,
    select,
    open,
    prepare,
    edit,
    accept,
    absorb,
  } = useShelfYear({
    shelfId,
    years: props.years,
    counts: props.counts,
    initial: props.initial,
    flow: flowRef,
    isFlowVisible: () => !inLibrary,
    onError: notify,
  });

  const choices = openYears(currentYear, counts, selected);

  const showList = (open: boolean) => {
    setListing(open);
    const url = new URL(window.location.href);
    url.searchParams.set("view", open ? "list" : "flow");
    window.history.replaceState(null, "", url);
  };

  // 목록을 연 채로 뒤로 가면 이 화면은 가려진 채 남는다. 다시 왔을 때 창이 움직임 없이 떠 있지 않게 닫아 둔다.
  // 화면을 떠난 것이 아니면(개발 모드의 두 번 그리기) 그대로 둔다
  useLayoutEffect(
    () => () => {
      if (window.location.pathname !== `/s/${shelfId}`) setListing(false);
    },
    [shelfId],
  );

  /** 내 서재에서 책을 골라 홈으로 갈 때. 누른 버튼이 사라지므로 초점을 책장으로 옮긴다 */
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
      // 목록에 없는 앞선 해도 주소로는 연다(page.tsx 와 같은 규칙)
      if (Number.isInteger(year) && year >= MIN_YEAR && year <= currentYear) void select(year);
    };
  });
  const revisited = useRef(false);
  useEffect(() => {
    const follow = () => followAddress.current();
    if (revisited.current) {
      follow(); // 순위에 갔다가 돌아왔다
      // 목록을 연 채로 떠났던 주소다. 목록은 떠날 때 닫았다
      const url = new URL(window.location.href);
      if (url.pathname === `/s/${shelfId}` && url.searchParams.get("view") === "list") {
        url.searchParams.set("view", "flow");
        window.history.replaceState(null, "", url);
      }
    }
    revisited.current = true;
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, [shelfId]);

  /** 별점 안내에서는 지금 보고 있지 않은 연도의 책에도 준다 */
  const rate = async (
    book: Pick<ShelfBook, "id" | "isbn13" | "rating">,
    rating: number | null,
    year = shelf.year,
  ) => {
    const apply = (value: number | null) => {
      edit(year, (books) => books.map((b) => (b.id === book.id ? { ...b, rating: value } : b)));
      // 받아 두지 않은 연도는 위에서 고칠 것이 없다
      if (year !== shelf.year) syncRating(shelfId, { id: book.id, isbn13: book.isbn13, year }, value);
    };
    const before = book.rating;
    apply(rating);
    const result = await saveYear(year, whileSaving(shelfId, rateBook({ entryId: book.id, rating }))).catch(
      () => null,
    );
    if (!result?.ok) {
      apply(before);
      notify(result?.message ?? t("rating.failed"));
      renew(year);
    } else {
      noteChanged(); // 어워드의 순위는 별점으로 정한다
    }
  };

  /** 목록 창에서만 뺀다 */
  const remove = async (book: ShelfBook) => {
    const { year } = shelf;
    const saving = saveYear(year, whileSaving(shelfId, removeBook({ entryId: book.id }), true)).catch(
      () => null,
    );
    const index = shelf.books.findIndex((b) => b.id === book.id);
    listRef.current?.capture();
    // 확인 창이 닫히며 초점을 옮길 때 다음 줄이 이미 제자리에 있게 한다
    flushSync(() => edit(year, (books) => books.filter((b) => b.id !== book.id)));
    const result = await saving;
    if (!result?.ok) {
      // 지우지 못한 책은 있던 자리에 다시 꽂는다
      listRef.current?.capture();
      edit(year, (books) => (books.some((b) => b.id === book.id) ? books : books.toSpliced(index, 0, book)));
      notify(result?.message ?? t("remove.failed"));
      renew(year);
    } else {
      // 어워드에서 추가한 책이었으면 거기서 다시 추가할 수 있다
      noteRemoved(shelfId, shelf, book.isbn13);
      if (book.rating !== null) noteChanged();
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
      const result = await saveYear(year, reorderBooks({ year, order: sent })).catch(() => null);
      if (result?.ok) queue.saved = result.order;
      if (queue.next) continue; // 그사이 또 옮겼다. 마지막 순서를 보낸 뒤에 맞춘다
      if (!result?.ok) {
        listRef.current?.capture();
        notify(result?.message ?? t("list.orderFailed"));
      }
      apply(queue.saved);
      // 다른 기기에서 책을 넣거나 뺐으면 책장을 다시 받는다
      if (!result?.ok || result.order.join() !== sent.join()) renew(year);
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

  // 새로 들어와 로고가 떠 있으면(components/entry.ts) 첫 화면의 그림까지 준비된 뒤에 걷는다. 펼칠 책이 없으면 바로 걷는다
  const prepared = async () => {
    await flowRef.current?.prepareImages();
    endSplash();
  };
  const isEmpty = shelf.books.length === 0;
  useEffect(() => {
    if (isEmpty) endSplash();
  }, [isEmpty]);

  const rehearsal = useMemoRehearsal(
    () => {
      if (inLibrary || listing || noting) return null;
      for (const book of shelf.books) {
        const cover = flowRef.current?.coverOf(book.id);
        if (cover) return { target: { year: shelf.year, book }, cover };
      }
      return null;
    },
    () => void prepared(),
  );

  // 책 꽂기 창은 공통 틀에 있다. 순위에 가 있는 동안에도 꽂은 책을 받을 수 있게 떠날 때 지우지 않는다
  const addBooks = useAddBooks();
  const [version, setVersion] = useState(0);
  const hintRating = ({ entryIds, shelf: { year, books } }: AddedBooks) => {
    const book = books.find(({ id }) => id === entryIds[0]);
    if (book) hintRef.current?.added({ id: book.id, isbn13: book.isbn13, year });
  };
  useLayoutEffect(() => {
    const shelf = {
      years,
      counts,
      year: selected,
      show: (added: AddedBooks) => {
        accept(added.shelf, added.entryIds[0]!);
        hintRating(added);
      },
      keep: (added: AddedBooks) => {
        absorb(added.shelf);
        setVersion((n) => n + 1);
        hintRating(added);
      },
    };
    addBooks.connect({ shelf });
  });

  const count = shelf.books.length;

  // 책장의 이름 · 연도와 서재의 제목이 같은 자리에 겹쳐 선다. 보이지 않는 쪽은 낭독기에도 들리지 않는다
  const LibraryTitle = inLibrary ? "h1" : "h2";
  const head = (
    <div className={styles.head}>
      <div className={styles.years} data-hidden={inLibrary ? "" : undefined}>
        <TitledYears title={t("nav.stand")}>
          <YearSelect
            years={choices}
            selected={selected}
            counts={counts}
            visible={!inLibrary}
            onSelect={(year) => void select(year)}
          />
        </TitledYears>
      </div>
      {/* 목록(Library.tsx)과 함께 떠오른다 */}
      <LibraryTitle className={cn(barTitle, inLibrary ? "animate-in duration-200 fade-in-0" : "invisible")}>
        {t("nav.library")}
      </LibraryTitle>
    </div>
  );

  // 처음 펼칠 표지는 화면을 그릴 코드가 오기 전에 받기 시작한다
  const firstCover = props.initialView !== "library" ? props.initial.books[0]?.coverUrl : null;
  const firstSharp = firstCover && imageAt(firstCover, "XL");

  return (
    <GaveUp value={gaveUp}>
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

      <main className={styles.screen}>
        <div data-bar className={styles.bar}>
          {head}
          {inLibrary ? (
            // 정렬하기(Library.tsx)가 서는 자리
            <span className="invisible w-[48px] shrink-0" />
          ) : (
            <EarlyPress onEarlyPress={() => showList(true)}>
              {(type) => (
                <button
                  ref={listButtonRef}
                  type={type}
                  aria-label={t("list.open")}
                  aria-haspopup="dialog"
                  title={t("list.open")}
                  onClick={() => showList(true)}
                  className={barButton}
                >
                  <ListIcon />
                </button>
              )}
            </EarlyPress>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {inLibrary ? t("nav.library") : t("shelf.summary", { year: shelf.year, count })}
        </p>
        <div
          ref={stageRef}
          className={cn(styles.stage, styles.pane)}
          data-hidden={inLibrary ? "" : undefined}
          data-side={stage?.side ? "" : undefined}
          data-short={stage?.short ? "" : undefined}
          style={
            {
              "--plank": `${PLANK}px`,
              "--below": `${stage?.below ?? 0}px`,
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
              onPick={openMemo}
              onRate={rate}
            />
          ) : null}
          {count === 0 && !waiting && (
            <div
              key={shelf.year}
              className={cn(
                "absolute inset-0 grid animate-in place-content-center justify-items-center gap-4 px-6 text-center transition-opacity duration-150 fade-in-0",
                // 다른 해로 떠나는 순간 사라진다. 지나온 해의 글이 새 연도 옆에 남지 않는다
                selected !== shelf.year && "pointer-events-none opacity-0",
              )}
            >
              <p className="text-lg font-bold">{t("shelf.empty", { year: shelf.year })}</p>
              <EarlyPress onEarlyPress={addBooks.open}>
                {(type) => (
                  <Button type={type} className="h-12 px-5" onClick={addBooks.open}>
                    <AddBookIcon className="size-5" />
                    {t("shelf.addFirst")}
                  </Button>
                )}
              </EarlyPress>
            </div>
          )}
        </div>

        <Activity mode={inLibrary ? "visible" : "hidden"}>
          <div className="absolute inset-0 animate-in duration-200 fade-in-0">
            <Library
              shelfId={shelfId}
              version={version}
              total={Object.values(counts).reduce((sum, n) => sum + n, 0)}
              onIntent={(book) => {
                prepare(book.year);
                if (book.coverUrl) flowRef.current?.preload(book.id, book.coverUrl);
              }}
              onOpen={(book) => void openFromLibrary(book)}
            />
          </div>
        </Activity>

        {waiting && (
          // 서재의 목록 위에서는 둥근 바탕을 깐다. 책장에서는 책이 이미 비켜났다
          <div className={cn(styles.stage, shelfIndicator)}>
            <LoadingIndicator now contained={inLibrary} label={t("shelf.loadingYear", { year: selected })} />
          </div>
        )}
        {/* 목록 창이 열려 있으면 그 안에 띄운다 */}
        <Toast text={listing ? "" : toast} className="bottom-(--toast-bottom)" />
      </main>

      <ShelfListDialog
        open={listing}
        onOpenChange={showList}
        opener={listButtonRef}
        demo={demo}
        toast={listing ? toast : ""}
        shelf={shelf}
        waiting={waiting}
        handle={listRef}
        onRemove={setRemoving}
        onReorder={(order) => void reorder(order)}
        onRate={rate}
      >
        <RemoveBookDialog
          book={removing}
          onClose={() => setRemoving(null)}
          onConfirm={(book) => {
            removedIndex.current = shelf.books.indexOf(book);
            void remove(book);
          }}
          finalFocus={focusAfterRemoval}
        />
      </ShelfListDialog>

      <MemoDialog
        target={noting}
        demo={demo}
        coverOf={(id) => flowRef.current?.coverOf(id) ?? null}
        shelfOf={() => flowRef.current?.focusTarget() ?? null}
        onOpen={openMemo}
        onClose={() => setNoting(null)}
        onMounted={(mounted) => flowRef.current?.holdImages(mounted)}
        onSaved={({ year, book }, memo) =>
          edit(year, (books) => books.map((b) => (b.id === book.id ? { ...b, memo } : b)))
        }
      />
      {rehearsal && !noting && <MemoRehearsal scene={rehearsal} demo={demo} />}

      <RatingHint
        ref={hintRef}
        shelfId={shelfId}
        view={inLibrary ? "library" : "flow"}
        isBusy={() => waiting || selected !== shelf.year || flowRef.current?.isIdle() === false}
        onRate={(book, rating) => void rate(book, rating, book.year)}
        focusTarget={() =>
          inLibrary
            ? document.querySelector<HTMLElement>("[data-library]")
            : (flowRef.current?.focusTarget() ?? null)
        }
      />
    </GaveUp>
  );
}
