import "server-only";
import { getBooks } from "@/features/books/book-info";
import { aladinUrlOf } from "@/features/books/store-links";
import { usesDemoBooks } from "@/lib/demo";
import { getRepository } from "@/lib/repository";
import type { Profile } from "@/lib/repository/types";
import { currentYear } from "./limits";
import type { LibraryBook, ShelfYear } from "./types";

export async function loadShelfYear(profileId: string, year: number): Promise<ShelfYear> {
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
        aladinUrl: aladinUrlOf(book, demo),
        memo: entry.memo,
      };
    }),
  };
}

/** 책장에 있는 연도(최근 연도부터), 연도마다 꽂은 권수, 처음 열 연도. 가입 연도는 책이 없어도 늘 있다 */
export async function loadShelfYears(
  owner: Pick<Profile, "id" | "createdAt">,
): Promise<{ years: number[]; counts: Record<number, number>; first: number }> {
  const stored = await (await getRepository()).listYears(owner.id);
  const withBooks = stored.filter(({ count }) => count > 0);
  const counts = Object.fromEntries(withBooks.map(({ year, count }) => [year, count]));
  const years = [...new Set([currentYear(owner.createdAt), ...stored.map(({ year }) => year)])].sort(
    (a, b) => b - a,
  );
  // 책이 있는 가장 최근 연도를 먼저 연다
  return { years, counts, first: withBooks[0]?.year ?? years[0]! };
}

/** 연도 구분 없이 모든 책을 한 번씩 */
export async function loadLibrary(profileId: string): Promise<LibraryBook[]> {
  const entries = await (await getRepository()).listLibrary(profileId);
  const books = await getBooks(entries);
  return entries.map(({ id, year, years, rating }, i) => {
    const { title, author, publisher, coverUrl, color, ink, status } = books[i]!;
    return { id, year, years, rating, title, author, publisher, coverUrl, color, ink, status };
  });
}
