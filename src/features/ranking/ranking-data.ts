import "server-only";
import { getBooks } from "@/features/books/book-info";
import type { BookInfo } from "@/features/books/types";
import { aladinUrlOf } from "@/features/books/store-links";
import { loadShelfYears } from "@/features/bookshelf/shelf-data";
import { usesDemoBooks } from "@/lib/demo";
import { getRepository } from "@/lib/repository";
import type { Profile } from "@/lib/repository/types";
import type { OwnBooks } from "./adding";

const RANK_LIMIT = 10;

export interface RankItem {
  rank: number;
  book: BookInfo;
  readers: number;
  averageRating: number;
  aladinUrl: string;
}

/** 그 연도에 읽은(별점을 준) 사람이 많은 순서. 같으면 평균 평점이 높은 책이 앞선다 */
export async function loadRanking(year: number): Promise<RankItem[]> {
  const ranked = await (await getRepository()).rankBooks(year, RANK_LIMIT);
  const books = await getBooks(ranked);
  const demo = usesDemoBooks();
  return ranked.map(({ readers, averageRating }, i) => ({
    rank: i + 1,
    book: books[i]!,
    readers,
    averageRating,
    aladinUrl: aladinUrlOf(books[i]!, demo),
  }));
}

/** 보는 사람이 순위의 책을 어느 연도에 추가했는지. 본인의 화면에만 보낸다. 못 읽으면 null 이고 순위는 그대로 보인다 */
export async function loadOwnBooks(
  viewer: Pick<Profile, "id" | "createdAt">,
  items: readonly RankItem[],
): Promise<OwnBooks | null> {
  try {
    const repository = await getRepository();
    const [{ years, counts }, library] = await Promise.all([
      loadShelfYears(viewer),
      repository.listLibrary(viewer.id),
    ]);
    const ranked = new Set(items.map(({ book }) => book.isbn13));
    const mine = library.filter(({ isbn13 }) => ranked.has(isbn13));
    return { years, counts, yearsOf: Object.fromEntries(mine.map(({ isbn13, years }) => [isbn13, years])) };
  } catch (error) {
    console.error(error);
    return null;
  }
}
