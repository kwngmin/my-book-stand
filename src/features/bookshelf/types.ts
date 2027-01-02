import type { BookInfo } from "@/features/books/types";

export interface ShelfBook extends BookInfo {
  /** 책장 기록의 id */
  id: string;
  rating: number | null;
  aladinUrl: string;
  /** 메모(없으면 null). 소개 화면의 예시 책에는 없다 */
  memo?: string | null;
}

/** 한 연도의 책장. 본인에게만 가지만, 화면에 쓰지 않는 사용자 id · 이름 · 이메일은 담지 않는다 */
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

/** 내 서재의 한 권. 여러 해에 꽂은 책도 한 줄이다. 누르면 가장 최근 연도의 것이 열린다 */
export type LibraryBook = Pick<
  BookInfo,
  "isbn13" | "title" | "author" | "publisher" | "coverUrl" | "color" | "ink" | "status"
> & {
  /** 가장 최근 연도의 책장 기록 */
  id: string;
  year: number;
  /** 꽂은 연도 모두. 최근 연도부터 */
  years: number[];
  /** 그 기록의 별점 */
  rating: number | null;
  /** 별점을 준 연도. 앞선 해에만 준 별점은 rating 에 없고 여기에만 있다 */
  ratedYears: number[];
};

/** 책장 화면이 다시 물어볼 때 받는 응답. 그사이 새로 생긴 연도도 함께 온다 */
export interface ShelfResponse extends ShelfYear {
  years: number[];
  /** 책이 있는 연도의 권수 */
  counts: Record<number, number>;
}

export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string };
