"use client";

import type { ReactNode } from "react";
import { PendingText } from "@/components/Loading";
import type { BookInfo } from "./types";
import { useBookTitle } from "./use-book-title";

type Named = Pick<BookInfo, "title"> & Partial<Pick<BookInfo, "status">>;

/** 화면에 보이는 책 제목. 아직 받는 중이면 막대로 자리를 지킨다 */
export function BookTitle({ book }: { book: Named }) {
  const title = useBookTitle().titleOf(book);
  return book.status === "pending" ? <PendingText width="7em">{title}</PendingText> : title;
}

/** 제목 아래의 지은이 줄. 받는 중에도 줄의 높이가 같다 */
export const BookByline = ({ book, children }: { book: Named; children: ReactNode }) =>
  book.status === "pending" ? <PendingText width="5em" height={10} /> : children;
