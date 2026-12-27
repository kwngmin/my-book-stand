"use client";

import { createContext, use, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useAddBooks } from "@/features/book-search/add-books";
import { addBooks } from "@/features/bookshelf/actions";
import { useT } from "@/i18n/client";
import { addingKey, setAdding, useAdding } from "./adding";
import { RankBookDialog } from "./RankBookDialog";
import type { RankItem } from "./ranking-data";

const OpenContext = createContext<(item: RankItem, card: HTMLElement) => void>(() => {});
/** 카드를 눌러 그 책의 창을 연다 */
export const useOpenRankBook = () => use(OpenContext);

/** 어워드의 카드와, 누르면 뜨는 창 하나 */
export function RankBooks({
  items,
  year,
  shelfId,
  children,
}: {
  items: RankItem[];
  year: number;
  /** 보는 사람의 독서기록부. 로그인하지 않았으면 null */
  shelfId: string | null;
  children: ReactNode;
}) {
  const t = useT();
  const link = useAddBooks();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<{ item: RankItem; year: number } | null>(null);
  const adding = useAdding();
  const cardRef = useRef<HTMLElement>(null);
  // 연 채로 뒤로 가면 이 화면은 가려진 채 남는다. 다시 왔을 때 창이 움직임 없이 떠 있지 않게 닫아 둔다
  useLayoutEffect(() => () => setOpen(false), []);

  const keyOf = (year: number, { book }: RankItem) => addingKey(shelfId, year, book.isbn13);

  const openBook = (item: RankItem, card: HTMLElement) => {
    cardRef.current = card;
    setPicked({ item, year });
    // 지난번에 실패한 글은 지운다
    const key = keyOf(year, item);
    if (adding[key]?.state === "failed") setAdding(key, { state: "idle" });
    setOpen(true);
  };

  /** 보고 있는 순위의 연도에 추가한다 */
  const add = async (item: RankItem, year: number) => {
    const key = keyOf(year, item);
    setAdding(key, { state: "saving" });
    const result = await addBooks({ isbn13s: [item.book.isbn13], year }).catch(() => null);
    if (!result?.ok)
      return setAdding(key, { state: "failed", message: result?.message ?? t("error.offline") });
    setAdding(key, { state: "added" });
    link.added(result);
  };

  // 받는 중이던 책의 정보가 창을 연 뒤에 오면 창에도 보인다
  const latest = picked?.year === year && items.find(({ book }) => book.isbn13 === picked.item.book.isbn13);
  const item = latest || picked?.item || null;
  const shownYear = picked?.year ?? year;

  return (
    <OpenContext value={openBook}>
      {children}
      <RankBookDialog
        open={open}
        onOpenChange={setOpen}
        opener={cardRef}
        item={item}
        year={shownYear}
        adding={(item && adding[keyOf(shownYear, item)]) ?? { state: "idle" }}
        onAdd={() => item && void add(item, shownYear)}
        signedIn={shelfId !== null}
      />
    </OpenContext>
  );
}
