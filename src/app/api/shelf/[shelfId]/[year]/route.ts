import { currentYear, MIN_YEAR } from "@/features/bookshelf/limits";
import { loadShelfYear, loadShelfYears } from "@/features/bookshelf/shelf-data";
import type { ShelfResponse } from "@/features/bookshelf/types";
import { ownShelfJson } from "@/lib/auth/own-shelf";

/** 연도를 바꿀 때 책장 화면이 받아 가는 한 연도의 책. 본인에게만 준다 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shelfId: string; year: string }> },
) {
  const { shelfId, year: rawYear } = await params;
  return ownShelfJson(shelfId, async (owner) => {
    const year = Number(rawYear);
    if (!Number.isInteger(year) || year < MIN_YEAR || year > currentYear()) return null;
    const [shelf, { years, counts }] = await Promise.all([
      loadShelfYear(owner.id, year),
      loadShelfYears(owner),
    ]);
    return { ...shelf, years, counts } satisfies ShelfResponse;
  });
}
