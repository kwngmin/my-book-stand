import "server-only";
import { getBooks } from "@/features/books/book-info";
import { aladinLink, aladinSearchLink } from "@/features/books/store-links";
import { usesDemoBooks } from "@/lib/demo";
import { getRepository } from "@/lib/repository";
import { currentYear } from "./limits";
import type { ShelfYear } from "./types";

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

/** 책이 있는 연도와 올해. 최근 연도부터 */
export async function loadShelfYears(profileId: string): Promise<number[]> {
  const years = await (await getRepository()).listYears(profileId);
  return [...new Set([currentYear(), ...years])].sort((a, b) => b - a);
}
