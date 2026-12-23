import type { BookInfo } from "@/features/books/types";

export interface ShelfBook extends BookInfo {
  /** 책장 기록의 id */
  id: string;
  rating: number | null;
  /** 다 읽은 날(YYYY-MM-DD). 본인에게만 내려간다 */
  finishedOn: string | null;
  aladinUrl: string;
}

/** 한 연도의 책장. 공개 응답이므로 사용자 id · 이름 · 이메일을 담지 않는다 */
export interface ShelfYear {
  year: number;
  books: ShelfBook[];
}

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };
