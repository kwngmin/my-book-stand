import "server-only";
import { cacheLife, io } from "next/cache";
import { getBooks } from "@/features/books/book-info";
import { aladinUrlOf } from "@/features/books/store-links";
import { isDevelopment } from "@/lib/env";
import { getScreenViewer } from "@/lib/auth/viewer";
import { usesDemoBooks } from "@/lib/demo";
import { getRepository } from "@/lib/repository";
import type { Entry, Profile } from "@/lib/repository/types";
import { currentYear, MIN_YEAR } from "./limits";
import type { LibraryBook, ShelfYear } from "./types";

export async function loadShelfYear(profileId: string, year: number): Promise<ShelfYear> {
  return toShelfYear(year, await (await getRepository()).listEntries(profileId, year));
}

/** 기록에 책 정보를 붙인다 */
export async function toShelfYear(year: number, entries: readonly Entry[]): Promise<ShelfYear> {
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
  return entries.map(({ id, isbn13, year, years, rating, ratedYears }, i) => {
    const { title, author, publisher, coverUrl, color, ink, status } = books[i]!;
    const entry = { id, isbn13, year, years, rating, ratedYears };
    return { ...entry, title, author, publisher, coverUrl, color, ink, status };
  });
}

async function readMyYears() {
  await io(); // 오늘 날짜는 요청마다 새로 읽는다
  const viewer = await getScreenViewer();
  return viewer && { viewer, ...(await loadShelfYears(viewer)) };
}

async function readMyYearsAhead() {
  "use cache: private";
  cacheLife("screen");
  return readMyYears();
}

/** 보는 사람과 그 책장의 연도. 로그인하지 않았으면 null. 틀과 화면이 한 요청에서 한 번만 읽는다 */
export const loadMyYears = isDevelopment ? readMyYears : readMyYearsAhead;

/**
 * 책장 화면이 DB 에서 읽는 모든 것. 로그인하지 않았으면 null, 본인의 주소가 아니면 mine 이 false 다.
 * 남의 주소인지 없는 주소인지는 저장소에서 찾아보지도 않는다. 그래서 두 경우의 응답과 걸리는 시간이 같다
 */
async function readShelf(shelfId: string, asked: number) {
  await io();
  const viewer = await getScreenViewer();
  if (!viewer) return null;
  if (viewer.publicId !== shelfId) return { mine: false as const };
  const { years, counts, first } = (await loadMyYears())!;
  const thisYear = currentYear();
  // 책이 없는 해도 볼 수 있다. 보기만 해서는 책장에 남지 않는다
  const canOpen = Number.isInteger(asked) && asked >= MIN_YEAR && asked <= thisYear;
  const year = canOpen ? asked : first;
  const entries = await (await getRepository()).listEntries(viewer.id, year);
  return { mine: true as const, years, counts, thisYear, year, entries };
}

async function readShelfAhead(shelfId: string, asked: number) {
  "use cache: private";
  cacheLife("screen");
  return readShelf(shelfId, asked);
}

/** 미리 받기에 담긴다(까닭은 README 의 "화면을 옮길 때") */
export const loadShelfScreen = isDevelopment ? readShelf : readShelfAhead;
