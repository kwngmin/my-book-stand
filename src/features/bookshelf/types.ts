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

/** 책장 화면이 다시 물어볼 때 받는 응답. 그사이 새로 생긴 연도도 함께 온다 */
export interface ShelfResponse extends ShelfYear {
  years: number[];
}

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };
