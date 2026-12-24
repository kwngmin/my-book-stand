import "server-only";
import { getBooks } from "@/features/books/book-info";
import { aladinLink, aladinSearchLink } from "@/features/books/store-links";
import type { BookInfo } from "@/features/books/types";
import { usesDemoBooks } from "@/lib/demo";
import { getRepository } from "@/lib/repository";

const RANK_LIMIT = 10;

export interface RankItem {
  rank: number;
  book: BookInfo;
  readers: number;
  averageRating: number | null;
  aladinUrl: string;
}

/** 그 연도에 꽂은 사람이 많은 순서. 같으면 평균 평점이 높은 책이 앞선다 */
export async function loadRanking(year: number): Promise<RankItem[]> {
  const ranked = await (await getRepository()).rankBooks(year, RANK_LIMIT);
  const books = await getBooks(ranked);
  const demo = usesDemoBooks();
  return ranked.map(({ isbn13, readers, averageRating }, i) => ({
    rank: i + 1,
    book: books[i]!,
    readers,
    averageRating,
    aladinUrl: demo ? aladinSearchLink(books[i]!.title) : aladinLink(isbn13),
  }));
}
