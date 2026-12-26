import "server-only";
import { getBooks } from "@/features/books/book-info";
import { aladinLink, aladinSearchLink } from "@/features/books/store-links";
import { usesDemoBooks } from "@/lib/demo";
import { getRepository } from "@/lib/repository";
import type { Profile } from "@/lib/repository/types";
import { currentYear } from "./limits";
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
        ...(isOwner && { memo: entry.memo }),
      };
    }),
  };
}

/**
 * 책장에 있는 연도(최근 연도부터), 연도마다 꽂은 권수, 처음 열 연도.
 * 주인에게는 가입 연도가 늘 있다. 가입일은 본인에게만 보이는 값이라, 남에게는 책이 있는 연도만 내보낸다.
 */
export async function loadShelfYears(
  owner: Pick<Profile, "id" | "createdAt">,
  isOwner: boolean,
): Promise<{ years: number[]; counts: Record<number, number>; first: number }> {
  const stored = await (await getRepository()).listYears(owner.id);
  const withBooks = stored.filter(({ count }) => count > 0);
  const filled = withBooks.map(({ year }) => year);
  const counts = Object.fromEntries(withBooks.map(({ year, count }) => [year, count]));
  const years = isOwner
    ? [...new Set([currentYear(owner.createdAt), ...stored.map(({ year }) => year)])].sort((a, b) => b - a)
    : filled;
  // 책이 있는 가장 최근 연도를 먼저 연다. 남의 빈 책장에는 올해만 보여 준다
  const first = filled[0] ?? years[0] ?? currentYear();
  return { years: years.length > 0 ? years : [first], counts, first };
}

/** 연도 구분 없이 모든 책을 한 번씩 */
export async function loadLibrary(profileId: string): Promise<LibraryBook[]> {
  const entries = await (await getRepository()).listLibrary(profileId);
  const books = await getBooks(entries);
  return entries.map(({ id, year, rating }, i) => {
    const { title, author, coverUrl, color, ink, status } = books[i]!;
    return { id, year, rating, title, author, coverUrl, color, ink, status };
  });
}
