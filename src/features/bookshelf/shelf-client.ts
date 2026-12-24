import type { ShelfResponse } from "./types";

/** 한 연도의 책장을 받아 온다. 실패하면 던진다 */
export async function fetchShelfYear(shelfId: string, year: number): Promise<ShelfResponse> {
  const response = await fetch(`/api/shelf/${shelfId}/${year}`);
  if (!response.ok) throw new Error(`책장 응답 ${response.status}`);
  return (await response.json()) as ShelfResponse;
}
