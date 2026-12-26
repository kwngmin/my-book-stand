import type { LibraryEntry } from "./types";

/** 나중에 꽂은 순서로 온 기록에서 같은 책을 하나로 모은다. 자리는 마지막에 꽂은 때, 기록은 가장 최근 연도의 것이다 */
export function uniqueBooks(entries: readonly LibraryEntry[]): LibraryEntry[] {
  const books = new Map<string, LibraryEntry>();
  for (const entry of entries) {
    const known = books.get(entry.isbn13);
    if (!known || entry.year > known.year) books.set(entry.isbn13, entry);
  }
  return [...books.values()];
}

/** 순서를 바꾸는 사이에 들어온 책은 새로 꽂은 책처럼 맨 앞에 두고, 나머지는 ids 의 순서로 놓는다 */
export function sortByIds<T extends { id: string }>(items: readonly T[], ids: readonly string[]): T[] {
  const rank = new Map(ids.map((id, i) => [id, i]));
  return items.toSorted((a, b) => (rank.get(a.id) ?? -1) - (rank.get(b.id) ?? -1));
}
