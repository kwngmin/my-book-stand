import "server-only";
import { cacheLife } from "next/cache";
import { after } from "next/server";
import { usesDemoBooks } from "@/lib/demo";
import { plateFromIsbn } from "./color";
import { resolveBookSize } from "./dimensions";
import { probeCover, probeSpine, toYes24ImageUrl } from "./image-probe";
import type { BookInfo, BookOrigin, BookSearchItem, BookSearchResult } from "./types";
import { fetchItemByIsbn, searchItems } from "./yes24-client";
import { isIsbn13, toYes24Link, type Yes24Item } from "./yes24-schema";

/** 책장을 이만큼만 기다린다. 못 받은 책은 자리만 잡아 먼저 보여 주고 뒤에서 마저 받는다 */
const SHELF_DEADLINE_MS = 2500;

interface BookKey {
  isbn13: string;
  itemId: number;
}

function placeholder({ isbn13, itemId }: BookKey, status: "pending" | "missing"): BookInfo {
  return {
    isbn13,
    itemId,
    title: "", // 안내글은 화면에서 고른 언어로 적는다(use-book-title.ts)
    author: "",
    publisher: "",
    link: toYes24Link("", itemId),
    coverUrl: null,
    spineUrl: null,
    ...resolveBookSize({
      width: null,
      length: null,
      height: null,
      pages: null,
      coverRatio: null,
      spineRatio: null,
    }),
    ...plateFromIsbn(isbn13),
    status,
  };
}

async function toBookInfo(item: Yes24Item, isbn13: string): Promise<BookInfo> {
  const cover = toYes24ImageUrl(item.cover);
  const spine = toYes24ImageUrl(item.sideCover);
  const [coverProbe, spineProbe] = await Promise.all([
    cover ? probeCover(cover) : null,
    spine ? probeSpine(spine) : null,
  ]);
  return {
    isbn13,
    itemId: item.itemId,
    title: item.title,
    author: item.author,
    publisher: item.publisher,
    link: toYes24Link(item.link, item.itemId),
    coverUrl: coverProbe ? cover : null,
    spineUrl: spineProbe ? spine : null,
    ...resolveBookSize({
      width: item.width,
      length: item.length,
      height: item.height,
      pages: item.pages,
      coverRatio: coverProbe?.ratio ?? null,
      spineRatio: spineProbe?.ratio ?? null,
    }),
    ...(coverProbe ? { color: coverProbe.color, ink: coverProbe.ink } : plateFromIsbn(isbn13)),
    status: "ready",
  };
}

/** 사람이 기다리는 책. 캐시 키를 바꾸지 않고 요청 순서만 앞당긴다 */
const urgent = new Set<string>();

/**
 * 모든 사용자가 함께 쓰는 임시 캐시(7일마다 갱신 · 30일 뒤 만료). DB 에는 저장하지 않는다.
 * 오류는 던져서 캐시되지 않게 하고, "없는 책"만 짧게 기억한다.
 */
async function getCachedBook(isbn13: string): Promise<BookInfo | null> {
  "use cache: remote";
  const item = await fetchItemByIsbn(isbn13, urgent.has(isbn13) ? "user" : "background");
  if (!item || item.adultYn === "Y") {
    cacheLife("bookMissing");
    return null;
  }
  const info = await toBookInfo(item, isbn13);
  cacheLife("bookInfo");
  return info;
}

/** 고른 쪽만 찾는다. 인자가 그대로 캐시 키라서 국내와 외국의 결과가 섞이지 않는다 */
async function getCachedSearch(query: string, origin: BookOrigin): Promise<BookSearchItem[]> {
  "use cache: remote";
  cacheLife("bookSearch");
  return toSearchItems(await searchItems(query, origin));
}

/** ISBN 은 한 권을 가리키므로 국내와 외국을 가리지 않고, 캐시도 함께 쓴다 */
async function getCachedIsbnSearch(isbn13: string): Promise<BookSearchItem[]> {
  "use cache: remote";
  cacheLife("bookSearch");
  const direct = await fetchItemByIsbn(isbn13, "user");
  let items = direct ? [direct] : await searchItems(isbn13, "BOOK");
  if (items.length === 0) items = await searchItems(isbn13, "FOREIGN");
  return toSearchItems(items);
}

function toSearchItems(items: Yes24Item[]): BookSearchItem[] {
  const seen = new Set<string>();
  return items.flatMap((item) => {
    // 책장은 누구에게나 공개되므로 성인 상품은 찾지도 꽂지도 못하게 한다
    if (item.adultYn === "Y" || !isIsbn13(item.isbn13) || seen.has(item.isbn13)) return [];
    seen.add(item.isbn13);
    return [
      {
        isbn13: item.isbn13,
        itemId: item.itemId,
        title: item.title,
        author: item.author,
        publisher: item.publisher,
        publishedOn: item.publishDate,
        coverUrl: toYes24ImageUrl(item.cover) ?? "",
        link: toYes24Link(item.link, item.itemId),
      },
    ];
  });
}

export async function searchBooks(query: string, origin: BookOrigin): Promise<BookSearchResult> {
  const anyOrigin = isIsbn13(query);
  if (usesDemoBooks()) {
    const { searchDemoBooks } = await import("@/features/demo/books");
    return { items: searchDemoBooks(query, origin), anyOrigin };
  }
  return {
    items: await (anyOrigin ? getCachedIsbnSearch(query) : getCachedSearch(query, origin)),
    anyOrigin,
  };
}

/** 꽂기 전에 확인한다. 예스24에 없거나 꽂을 수 없는 책이면 null, 예스24 오류는 그대로 던진다 */
export async function getBookNow(isbn13: string): Promise<BookInfo | null> {
  urgent.add(isbn13);
  try {
    return await getBook(isbn13);
  } finally {
    urgent.delete(isbn13);
  }
}

async function getBook(isbn13: string): Promise<BookInfo | null> {
  if (usesDemoBooks()) return (await import("@/features/demo/books")).findDemoBook(isbn13);
  return getCachedBook(isbn13);
}

/** 여러 권을 한꺼번에. 한 권이 실패하거나 늦어도 나머지는 그대로 보인다 */
export async function getBooks(keys: BookKey[]): Promise<BookInfo[]> {
  const loads = keys.map(async (key) => {
    try {
      return (await getBook(key.isbn13)) ?? placeholder(key, "missing");
    } catch (error) {
      console.error("책 정보를 받지 못했습니다", key.isbn13, error);
      return placeholder(key, "pending");
    }
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(resolve, SHELF_DEADLINE_MS, null);
  });
  const books = await Promise.all(
    loads.map(async (load, i) => (await Promise.race([load, deadline])) ?? placeholder(keys[i]!, "pending")),
  );
  clearTimeout(timer);
  if (books.some((book) => book.status === "pending")) after(() => Promise.allSettled(loads));
  return books;
}
