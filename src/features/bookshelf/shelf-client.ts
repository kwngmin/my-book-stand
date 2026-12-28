import { dropDocument } from "@/components/my-shelf";
import type { LibraryBook, ShelfResponse } from "./types";

/** 내 책장을 열어 둔 채 다른 탭에서 로그아웃하거나 계정을 바꿨으면 404 가 온다. 화면에 남은 책장을 버린다 */
export const askOwn = async (url: string, init?: RequestInit) => {
  const response = await fetch(url, init);
  if (response.status === 404) dropDocument();
  if (!response.ok) throw new Error(`독서기록부 응답 ${response.status}`);
  return response;
};

/** 한 연도의 책장을 받아 온다. 실패하면 던진다 */
export async function fetchShelfYear(shelfId: string, year: number): Promise<ShelfResponse> {
  const response = await askOwn(`/api/shelf/${shelfId}/${year}`);
  return (await response.json()) as ShelfResponse;
}

/** 그 책장의 모든 책. 실패하면 던진다 */
export async function fetchLibrary(
  shelfId: string,
  ask: (url: string) => Promise<Response> = askOwn,
): Promise<LibraryBook[]> {
  const response = await ask(`/api/library/${shelfId}`);
  return ((await response.json()) as { books: LibraryBook[] }).books;
}
