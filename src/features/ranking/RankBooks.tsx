"use client";

import { createContext, use, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { EarlyPress } from "@/components/EarlyPress";
import { useAddBooks } from "@/features/book-search/add-books";
import { addBooks } from "@/features/bookshelf/actions";
import { openYears } from "@/features/bookshelf/limits";
import { useT } from "@/i18n/client";
import {
  addingKey,
  countsOf,
  noteAdded,
  setAdding,
  statusOf,
  useAdding,
  type AddStatus,
  type OwnBooks,
} from "./adding";
import { RankBookDialog } from "./RankBookDialog";
import type { RankItem } from "./ranking-data";

const OpenContext = createContext<(item: RankItem, card: HTMLElement) => void>(() => {});
/** 카드를 눌러 그 책의 창을 연다 */
export const useOpenRankBook = () => use(OpenContext);

interface RankBooksProps {
  items: RankItem[];
  /** 보고 있는 순위의 연도 */
  year: number;
  /** 한국 시간 기준 올해. 책은 올해까지 추가할 수 있다 */
  thisYear: number;
  /** 보는 사람의 독서기록부. 로그인하지 않았으면 null */
  shelfId: string | null;
  /** 그 독서기록부의 책. 순위를 기다리게 하지 않으려고 나중에 받는다 */
  own: Promise<OwnBooks | null> | null;
  children: ReactNode;
}

/** 어워드의 카드와, 누르면 뜨는 창 하나 */
export function RankBooks({ items, year, thisYear, shelfId, own: coming, children }: RankBooksProps) {
  const t = useT();
  const link = useAddBooks();
  const [open, setOpen] = useState(false);
  /** target 은 추가할 연도. 창에서 고를 수 있고, 순위의 연도와는 따로다 */
  const [picked, setPicked] = useState<{ item: RankItem; year: number; target: number } | null>(null);
  const [own, setOwn] = useState<OwnBooks | null>(null);
  const store = useAdding();
  const cardRef = useRef<HTMLElement>(null);
  // 연 채로 뒤로 가면 이 화면은 가려진 채 남는다. 다시 왔을 때 창이 움직임 없이 떠 있지 않게 닫아 둔다
  useLayoutEffect(() => () => setOpen(false), []);
  useEffect(() => {
    let live = true;
    coming?.then(
      (next) => live && setOwn(next),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [coming]);

  /** 지난번에 실패한 글은 지운다 */
  const forgetFailure = (year: number, { book }: RankItem) => {
    const key = addingKey(shelfId, year, book.isbn13);
    if (store.adding[key]?.state === "failed") setAdding(key, { state: "idle" });
  };

  const openBook = (item: RankItem, card: HTMLElement) => {
    cardRef.current = card;
    setPicked({ item, year, target: year });
    forgetFailure(year, item);
    setOpen(true);
  };

  /** 스크립트가 붙기 전에 누른 카드. 여러 장이면 마지막 것만 연다 */
  const openEarly = (pressed: string[]) => {
    const isbn13 = pressed.at(-1);
    const item = items.find(({ book }) => book.isbn13 === isbn13);
    const card = document.querySelector<HTMLElement>(`[data-rank-book][value="${item?.book.isbn13}"]`);
    if (item && card) openBook(item, card);
  };

  /** 누른 때의 연도에 추가한다 */
  const add = async ({ book }: RankItem, year: number) => {
    const key = addingKey(shelfId, year, book.isbn13);
    setAdding(key, { state: "saving" });
    const result = await addBooks({ isbn13s: [book.isbn13], year }).catch(() => null);
    if (!result?.ok)
      return setAdding(key, { state: "failed", message: result?.message ?? t("error.offline") });
    if (shelfId) noteAdded(shelfId, result.shelf);
    setAdding(key, { state: "idle" });
    link.added(result);
  };

  // 받는 중이던 책의 정보가 창을 연 뒤에 오면 창에도 보인다
  const latest = picked?.year === year && items.find(({ book }) => book.isbn13 === picked.item.book.isbn13);
  const item = latest || picked?.item || null;
  const target = picked?.target ?? year;
  const choices = openYears(thisYear, countsOf(store, shelfId, own), picked?.year ?? year, target);
  const statuses: Record<number, AddStatus> = item
    ? Object.fromEntries(choices.map((each) => [each, statusOf(store, shelfId, own, each, item.book.isbn13)]))
    : {};

  return (
    <OpenContext value={openBook}>
      {/* 카드가 많아 폼 하나로 모두 감싼다 */}
      <EarlyPress onEarlyPress={openEarly}>{() => children}</EarlyPress>
      <RankBookDialog
        open={open}
        onOpenChange={setOpen}
        opener={cardRef}
        item={item}
        years={choices}
        year={target}
        statuses={statuses}
        onYear={(next) => {
          if (!picked || !item) return;
          forgetFailure(next, item);
          setPicked({ ...picked, target: next });
        }}
        onAdd={() => item && void add(item, target)}
        signedIn={shelfId !== null}
      />
    </OpenContext>
  );
}
