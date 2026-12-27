"use client";

import { createContext, use, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useAddBooks } from "@/features/book-search/add-books";
import { addBooks } from "@/features/bookshelf/actions";
import { useT } from "@/i18n/client";
import { RankBookDialog, type Adding } from "./RankBookDialog";
import type { RankItem } from "./ranking-data";

const OpenContext = createContext<(item: RankItem, card: HTMLElement) => void>(() => {});
/** 카드를 눌러 그 책의 창을 연다 */
export const useOpenRankBook = () => use(OpenContext);

const keyOf = (year: number, { book }: RankItem) => `${year}-${book.isbn13}`;

/**
 * 어워드의 카드와, 누르면 뜨는 창 하나. 추가하는 중인지와 결과는 연도와 책마다 따로 기억한다.
 * 저장하는 사이에 창을 닫고 다른 책을 열거나 연도를 바꿔도 결과가 그 책에만 붙는다
 */
export function RankBooks({
  items,
  year,
  signedIn,
  demo,
  children,
}: {
  items: RankItem[];
  year: number;
  signedIn: boolean;
  demo: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const link = useAddBooks();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<{ item: RankItem; year: number } | null>(null);
  const [adding, setAdding] = useState<Record<string, Adding>>({});
  const cardRef = useRef<HTMLElement>(null);

  // 떠난 화면은 가려진 채 남는다. 그사이 독서기록부에서 뺀 책도 돌아와 다시 추가할 수 있게 추가했다는 표시는 떠날 때 지운다
  useLayoutEffect(
    () => () =>
      setAdding((prev) =>
        Object.fromEntries(Object.entries(prev).filter(([, { state }]) => state !== "added")),
      ),
    [],
  );

  const tell = (key: string, state: Adding) => setAdding((prev) => ({ ...prev, [key]: state }));

  const openBook = (item: RankItem, card: HTMLElement) => {
    cardRef.current = card;
    setPicked({ item, year });
    // 지난번에 실패한 글은 지운다
    const key = keyOf(year, item);
    if (adding[key]?.state === "failed") tell(key, { state: "idle" });
    setOpen(true);
  };

  /** 보고 있는 순위의 연도에 추가한다 */
  const add = async (item: RankItem, year: number) => {
    const key = keyOf(year, item);
    tell(key, { state: "saving" });
    const result = await addBooks({ isbn13s: [item.book.isbn13], year }).catch(() => null);
    if (!result?.ok) return tell(key, { state: "failed", message: result?.message ?? t("error.offline") });
    tell(key, { state: "added" });
    link.added(result);
  };

  // 받는 중이던 책의 정보가 창을 연 뒤에 오면 창에도 보인다
  const latest = picked?.year === year && items.find(({ book }) => book.isbn13 === picked.item.book.isbn13);
  const item = latest || picked?.item;

  return (
    <OpenContext value={openBook}>
      {children}
      {item && (
        <RankBookDialog
          open={open}
          onOpenChange={setOpen}
          opener={cardRef}
          item={item}
          adding={adding[keyOf(picked!.year, item)] ?? { state: "idle" }}
          onAdd={() => void add(item, picked!.year)}
          signedIn={signedIn}
          demo={demo}
        />
      )}
    </OpenContext>
  );
}
