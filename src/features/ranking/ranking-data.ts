import "server-only";
import { cacheLife, io } from "next/cache";
import { getBooks } from "@/features/books/book-info";
import type { BookInfo } from "@/features/books/types";
import { aladinUrlOf } from "@/features/books/store-links";
import { currentYear, openYears } from "@/features/bookshelf/limits";
import { loadMyYears } from "@/features/bookshelf/shelf-data";
import { getScreenViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";
import { isDevelopment } from "@/lib/env";
import { getRepository } from "@/lib/repository";
import type { RankedBook } from "@/lib/repository/types";
import type { OwnBooks } from "./adding";

const RANK_LIMIT = 10;

export interface RankItem {
  rank: number;
  book: BookInfo;
  readers: number;
  averageRating: number;
  aladinUrl: string;
}

/**
 * 어워드 화면이 DB 에서 읽는 모든 것. 그 연도에 읽은(별점을 준) 사람이 많은 순서다. 같으면 평균 평점이 높은 책이 앞선다.
 * viewer 는 보는 사람의 책장이고 로그인하지 않았으면 null 이다
 */
async function readRanking(asked: number) {
  await io(); // 오늘 날짜는 요청마다 새로 읽는다
  const [viewer, repository] = await Promise.all([getScreenViewer(), getRepository()]);
  const thisYear = currentYear();
  // 앞선 해는 순위가 있을 때만 나온다
  const years = openYears(thisYear, {}, ...(await repository.listRankingYears()));
  const year = years.includes(asked) ? asked : thisYear;
  const ranked = await repository.rankBooks(year, RANK_LIMIT);
  return { viewer: viewer?.publicId ?? null, thisYear, years, year, ranked };
}

async function readRankingAhead(asked: number) {
  "use cache: private";
  cacheLife("screen");
  return readRanking(asked);
}

/** 미리 받기에 담긴다(까닭은 README 의 "화면을 옮길 때") */
export const loadRankingScreen = isDevelopment ? readRanking : readRankingAhead;

/** 순위에 책 정보를 붙인다 */
export async function toRankItems(ranked: readonly RankedBook[]): Promise<RankItem[]> {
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
async function readOwnBooks(isbns: readonly string[]): Promise<OwnBooks | null> {
  await io();
  try {
    const [shelf, repository] = await Promise.all([loadMyYears(), getRepository()]);
    if (!shelf) return null;
    const { viewer, counts } = shelf;
    const library = await repository.listLibrary(viewer.id);
    const mine = library.filter(({ isbn13 }) => isbns.includes(isbn13));
    return { counts, yearsOf: Object.fromEntries(mine.map(({ isbn13, years }) => [isbn13, years])) };
  } catch (error) {
    console.error(error);
    return null;
  }
}

async function readOwnBooksAhead(isbns: readonly string[]) {
  "use cache: private";
  cacheLife("screen");
  return readOwnBooks(isbns);
}

export const loadOwnBooks = isDevelopment ? readOwnBooks : readOwnBooksAhead;
