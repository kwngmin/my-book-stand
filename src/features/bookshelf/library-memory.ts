import { fetchLibrary } from "./shelf-client";
import type { LibraryBook, ShelfYear } from "./types";

/**
 * 받은 내 서재. 이 문서의 메모리에만 있고 기기에는 남기지 않는다. 보는 사람이 바뀌면 문서를 새로 받으므로 함께 사라진다.
 * 서재를 열기 전에 미리 받아 두고, 독서기록부에서 고친 것을 바로 넣어 옛 목록이 보였다 바뀌지 않게 한다
 */
let kept: { shelfId: string; books: LibraryBook[] } | null = null;
let loading: { shelfId: string; request: Promise<LibraryBook[]> } | null = null;
/** 저장하는 중인 일의 수와, 목록이 바뀐 횟수. 그사이 도착한 옛 응답을 버리는 데 쓴다 */
let saving = 0;
let edits = 0;
/** 목록을 처음 받기 전에 고친 연도들의 지금 모습. 고치기 전에 읽은 첫 목록이 오면 여기에 맞춘다 */
let early: { shelfId: string; years: Map<number, ShelfYear> } | null = null;
const listeners = new Set<() => void>();

const keep = (shelfId: string, books: LibraryBook[]) => {
  if (kept?.shelfId === shelfId && JSON.stringify(kept.books) === JSON.stringify(books)) return;
  kept = { shelfId, books };
  early = null;
  for (const listener of listeners) listener();
};

export const keptLibrary = (shelfId: string) => (kept?.shelfId === shelfId ? kept.books : null);

export const watchLibrary = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** 고치기 전에 읽었을 수 있는 첫 목록에 그사이 고친 것을 넣는다 */
const catchUp = (shelfId: string, books: LibraryBook[]) =>
  early?.shelfId === shelfId ? [...early.years.values()].reduce(withYear, books) : books;

/** 새로 받는다. 받는 사이에 고쳤으면 그 응답은 쓰지 않는다. 처음 받는 것이면 고친 것을 넣어 쓴다. 실패하면 던진다 */
export function loadLibrary(
  shelfId: string,
  ask?: (url: string) => Promise<Response>,
): Promise<LibraryBook[]> {
  if (loading?.shelfId === shelfId) return loading.request;
  const seen = edits;
  const request = fetchLibrary(shelfId, ask)
    .then((books) => {
      if (saving === 0 && seen === edits) keep(shelfId, books);
      else if (!keptLibrary(shelfId)) keep(shelfId, catchUp(shelfId, books));
      return keptLibrary(shelfId) ?? books;
    })
    .finally(() => {
      if (loading?.request === request) loading = null;
    });
  loading = { shelfId, request };
  return request;
}

/**
 * 고친 것을 저장하는 동안 도착한 옛 목록을 막는다. 그런 목록이 있었거나 refill(뺀 책의 앞선 해 기록처럼 여기서 모르는 것이
 * 생겼다)이면 저장이 끝난 뒤 뒤에서 다시 받는다
 */
export async function whileSaving<T>(shelfId: string, save: Promise<T>, refill = false): Promise<T> {
  let raced = loading !== null;
  saving++;
  edits++;
  try {
    return await save;
  } finally {
    saving--;
    edits++;
    raced ||= loading !== null;
    if (raced || (refill && keptLibrary(shelfId))) {
      loading = null;
      loadLibrary(shelfId).catch(() => {});
    }
  }
}

/** 그 연도의 별점에 맞춘 ratedYears. 그대로면 받은 것을 돌려준다 */
const ratedIn = (years: number[], year: number, rating: number | null) => {
  if (years.includes(year) === (rating !== null)) return years;
  return rating === null ? years.filter((each) => each !== year) : [...years, year];
};

/**
 * 한 연도의 지금 모습을 서재의 목록에 넣는다. 책마다 기록은 가장 최근 연도의 것이고, 새로 꽂은 책이 맨 앞이다
 * (repository/library.ts 의 uniqueBooks 와 같은 규칙). 달라진 것이 없으면 받은 목록을 그대로 돌려준다
 */
export function withYear(library: LibraryBook[], { year, books }: ShelfYear): LibraryBook[] {
  const coming = new Map(books.map((book) => [book.isbn13, book]));
  let changed = false;
  const rest = library.flatMap((book) => {
    const entry = coming.get(book.isbn13);
    if (!book.years.includes(year)) return [book];
    if (entry) {
      coming.delete(book.isbn13);
      const ratedYears = ratedIn(book.ratedYears, year, entry.rating);
      const own = book.year === year ? { id: entry.id, rating: entry.rating } : book;
      if (own.id === book.id && own.rating === book.rating && ratedYears === book.ratedYears) return [book];
      changed = true;
      return [{ ...book, id: own.id, rating: own.rating, ratedYears }];
    }
    changed = true;
    const years = book.years.filter((each) => each !== year);
    // 앞선 해의 기록과 별점은 모른다. 뒤에서 받는 목록이 채운다
    const ratedYears = ratedIn(book.ratedYears, year, null);
    return years.length > 0 ? [{ ...book, years, year: years[0]!, ratedYears }] : [];
  });
  // 이 연도에 새로 꽂은 책. 다른 해에 이미 있었으면 그 줄이 맨 앞으로 온다
  const fresh = books
    .filter(({ isbn13 }) => coming.has(isbn13))
    .map((entry): LibraryBook => {
      const known = rest.find(({ isbn13 }) => isbn13 === entry.isbn13);
      const { id, isbn13, rating, title, author, publisher, coverUrl, color, ink, status } = entry;
      const mine = { id, isbn13, year, rating, title, author, publisher, coverUrl, color, ink, status };
      const ratedYears = ratedIn(known?.ratedYears ?? [], year, rating);
      if (!known) return { ...mine, years: [year], ratedYears };
      const years = [...known.years, year].sort((a, b) => b - a);
      return { ...(known.year > year ? known : mine), years, ratedYears };
    });
  if (fresh.length === 0) return changed ? rest : library;
  return [...fresh, ...rest.filter(({ isbn13 }) => !coming.has(isbn13))];
}

/** 독서기록부에서 고친 한 연도를 받아 둔 목록에 바로 넣는다 */
export function syncLibrary(shelfId: string, shelf: ShelfYear) {
  edits++;
  const books = keptLibrary(shelfId);
  if (books) return keep(shelfId, withYear(books, shelf));
  if (early?.shelfId !== shelfId) early = { shelfId, years: new Map() };
  early.years.set(shelf.year, shelf);
}

/** 책장에 펼쳐 두지 않은 연도의 책에 준 별점을 받아 둔 목록에 바로 넣는다 */
export function syncRating(
  shelfId: string,
  { id, isbn13, year }: Pick<LibraryBook, "id" | "isbn13" | "year">,
  rating: number | null,
) {
  const books = keptLibrary(shelfId);
  if (!books) return;
  edits++;
  const rate = (book: LibraryBook) => ({
    ...book,
    rating: book.id === id ? rating : book.rating,
    ratedYears: ratedIn(book.ratedYears, year, rating),
  });
  keep(
    shelfId,
    books.map((book) => (book.isbn13 === isbn13 ? rate(book) : book)),
  );
}

/**
 * 열기 전에 미리 받아 둔다. 실패하면 열 때 다시 받는다. 보는 사람이 바뀌어 받지 못해도 여기서는 문서를 새로 받지 않는다.
 * 아무것도 누르지 않았는데 화면이 바뀌면 그 순간 누른 것을 잃는다. 화면을 옮길 때 알아챈다(my-shelf.ts)
 */
export const loadLibraryAhead = (shelfId: string) =>
  void loadLibrary(shelfId, async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`내 서재 응답 ${response.status}`);
    return response;
  }).catch(() => {});
