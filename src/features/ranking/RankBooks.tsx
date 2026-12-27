"use client";

import { createContext, use, useRef, useState, type ReactNode } from "react";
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
  demo,
  children,
}: {
  items: RankItem[];
  year: number;
  /** 보는 사람의 독서기록부. 로그인하지 않았으면 null */
  shelfId: string | null;
  demo: boolean;
  children: ReactNode;
}) {
  const t = useT();
  const link = useAddBooks();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<{ item: RankItem; year: number } | null>(null);
  const adding = useAdding();
  const cardRef = useRef<HTMLElement>(null);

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
          year={picked!.year}
          adding={adding[keyOf(picked!.year, item)] ?? { state: "idle" }}
          onAdd={() => void add(item, picked!.year)}
          signedIn={shelfId !== null}
          demo={demo}
        />
      )}
    </OpenContext>
  );
}
