import type { LibraryBook, ShelfResponse } from "./types";

/** 한 연도의 책장을 받아 온다. 실패하면 던진다 */
export async function fetchShelfYear(shelfId: string, year: number): Promise<ShelfResponse> {
  const response = await fetch(`/api/shelf/${shelfId}/${year}`);
  if (!response.ok) throw new Error(`책장 응답 ${response.status}`);
  return (await response.json()) as ShelfResponse;
}

/** 그 책장의 모든 책. 실패하면 던진다 */
export async function fetchLibrary(shelfId: string): Promise<LibraryBook[]> {
  const response = await fetch(`/api/library/${shelfId}`);
  if (!response.ok) throw new Error(`라이브러리 응답 ${response.status}`);
  return ((await response.json()) as { books: LibraryBook[] }).books;
}
