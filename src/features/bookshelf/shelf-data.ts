import "server-only";
import { getBooks } from "@/features/books/book-info";
import { aladinLink, aladinSearchLink } from "@/features/books/store-links";
import { usesDemoBooks } from "@/lib/demo";
import { getRepository } from "@/lib/repository";
import type { LibraryBook, ShelfYear } from "./types";

export async function loadShelfYear(profileId: string, year: number, isOwner: boolean): Promise<ShelfYear> {
  const entries = await (await getRepository()).listEntries(profileId, year);
  const books = await getBooks(entries);
  const demo = usesDemoBooks();
  return {
    year,
    books: entries.map((entry, i) => {
      const book = books[i]!;
      return {
        ...book,
        id: entry.id,
        rating: entry.rating,
        finishedOn: isOwner ? entry.finishedOn : null,
        aladinUrl: demo ? aladinSearchLink(book.title.replace(/ \d$/, "")) : aladinLink(entry.isbn13),
      };
    }),
  };
}

/** 책이 있는 연도. 최근 연도부터 */
export async function loadShelfYears(profileId: string): Promise<number[]> {
  return (await (await getRepository()).listYears(profileId)).toSorted((a, b) => b - a);
}

/** 연도 구분 없이 모든 책을 한 번씩 */
export async function loadLibrary(profileId: string): Promise<LibraryBook[]> {
  const entries = await (await getRepository()).listLibrary(profileId);
  const books = await getBooks(entries);
  return entries.map(({ id, year }, i) => {
    const { title, author, link, coverUrl, color, ink, status } = books[i]!;
    return { id, year, title, author, link, coverUrl, color, ink, status };
  });
}
