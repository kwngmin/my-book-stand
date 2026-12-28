"use client";

import { createContext, use } from "react";
import type { AddedBooks } from "@/features/bookshelf/actions";

/** 내 책장 화면이 책 꽂기 창에 알려 주는 것. 순위에 가 있는 동안에는 가려진 채 남아 있다 */
export interface MyShelf {
  years: number[];
  /** 연도마다 꽂은 권수 */
  counts: Readonly<Record<number, number>>;
  /** 보고 있는 연도 */
  year: number;
  /** 꽂은 연도로 옮겨 가서 그 책을 펼친다 */
  show: (added: AddedBooks) => void;
  /** 보던 곳은 그대로 두고 책장에만 넣는다 */
  keep: (added: AddedBooks) => void;
}

interface Links {
  shelf: MyShelf | null;
  open: () => void;
  /** 다른 곳(순위의 책)에서 꽂은 것을 내 책장에도 넣는다 */
  added: (added: AddedBooks) => void;
}

/** 책 꽂기 창(AddBooks)과 화면을 잇는다. 창은 세 화면의 공통 틀에 하나만 있다. 값이 바뀌어도 다시 그리지 않는다 */
export function createLink() {
  /** 창이 이어지기 전에 열려고 했는지. "첫 책 추가"는 창보다 먼저 붙을 수 있다. 이어지면 연다 */
  let wanted = false;
  const links: Links = { shelf: null, open: () => void (wanted = true), added: () => {} };
  return {
    connect: (part: Partial<Links>) => {
      Object.assign(links, part);
      if (!part.open || !wanted) return;
      wanted = false;
      part.open();
    },
    myShelf: () => links.shelf,
    open: () => links.open(),
    added: (added: AddedBooks) => links.added(added),
  };
}

export const AddBooksContext = createContext<ReturnType<typeof createLink> | null>(null);

export function useAddBooks() {
  const link = use(AddBooksContext);
  if (!link) throw new Error("공통 틀 안에서만 쓴다");
  return link;
}
