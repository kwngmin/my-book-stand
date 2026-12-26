import type { BookInfo } from "@/features/books/types";

export interface ShelfBook extends BookInfo {
  /** 책장 기록의 id */
  id: string;
  rating: number | null;
  /** 다 읽은 날(YYYY-MM-DD). 본인에게만 내려간다 */
  finishedOn: string | null;
  aladinUrl: string;
  /** 메모(없으면 null). 책장 주인에게만 내려간다. 남의 책장이면 이 이름조차 응답에 없다 */
  memo?: string | null;
}

/** 한 연도의 책장. 공개 응답이므로 사용자 id · 이름 · 이메일을 담지 않는다 */
export interface ShelfYear {
  year: number;
  books: ShelfBook[];
}

/** 책장을 바꾸면서 가운데로 데려올 책 */
export interface ShelfFocus {
  id: string;
  /** 새로 꽂은 책 — 위에서 떨어진다 */
  isNew: boolean;
}

/** 라이브러리의 한 권. 언제 읽었는지는 화면에 적지 않고, 누르면 갈 곳을 찾는 데만 쓴다 */
export type LibraryBook = Pick<BookInfo, "title" | "author" | "coverUrl" | "color" | "ink" | "status"> & {
  /** 가장 최근 연도의 책장 기록 */
  id: string;
  year: number;
  /** 그 기록의 별점. 책장에서도 누구에게나 보이는 값이다 */
  rating: number | null;
};

/** 책장 화면이 다시 물어볼 때 받는 응답. 그사이 새로 생긴 연도도 함께 온다 */
export interface ShelfResponse extends ShelfYear {
  years: number[];
  /** 책이 있는 연도의 권수 */
  counts: Record<number, number>;
}

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };
