import type { LibraryBook } from "./types";

export const LIBRARY_SORTS = [
  { value: "recent", label: "sort.recent" },
  { value: "title", label: "sort.byTitle" },
  { value: "author", label: "sort.byAuthor" },
  { value: "rating", label: "sort.byRating" },
] as const;

export type LibrarySort = (typeof LIBRARY_SORTS)[number]["value"];

const korean = new Intl.Collator("ko", { numeric: true });

/** 있는 것끼리는 compare 로 견주고, 없는 것(null)은 맨 뒤로 보낸다 */
const by =
  <T>(valueOf: (book: LibraryBook) => T | null, compare: (a: T, b: T) => number) =>
  (a: LibraryBook, b: LibraryBook) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return compare(x, y);
  };

/** 정보를 불러오지 못한 책은 견줄 제목이 없다 */
const known = (book: LibraryBook, text: string) => (book.status === "ready" && text) || null;

const ORDERS = {
  title: by((book) => known(book, book.title), korean.compare),
  author: by((book) => known(book, book.author), korean.compare),
  rating: by<number>(
    (book) => book.rating,
    (a, b) => b - a,
  ),
};

/** 서버는 최근에 꽂은 책부터 보낸다. 같은 값이면 그 순서가 남는다 */
export const sortLibrary = (books: readonly LibraryBook[], sort: LibrarySort): readonly LibraryBook[] =>
  sort === "recent" ? books : books.toSorted(ORDERS[sort]);

// 고른 정렬. 저장하지 않으므로 새로고침하면 기본값이고, 화면을 새로 그려도 남도록 컴포넌트 밖에 둔다
let chosen: LibrarySort = "recent";
const listeners = new Set<() => void>();

export const librarySort = {
  get: () => chosen,
  /** 서버에서는 늘 기본값이다 */
  initial: (): LibrarySort => "recent",
  set(sort: LibrarySort) {
    chosen = sort;
    for (const notify of listeners) notify();
  },
  subscribe(onChange: () => void) {
    listeners.add(onChange);
    return () => void listeners.delete(onChange);
  },
};
