import "server-only";
import { getBooks } from "@/features/books/book-info";
import type { BookInfo } from "@/features/books/types";
import { aladinUrlOf } from "@/features/books/store-links";
import { usesDemoBooks } from "@/lib/demo";
import { getRepository } from "@/lib/repository";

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
