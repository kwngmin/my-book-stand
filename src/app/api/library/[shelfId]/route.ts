import { loadLibrary } from "@/features/bookshelf/shelf-data";
import { ownShelfJson } from "@/lib/auth/own-shelf";

/** 내 서재가 받아 가는 모든 책. 본인에게만 준다 */
export async function GET(_request: Request, { params }: { params: Promise<{ shelfId: string }> }) {
  const { shelfId } = await params;
  return ownShelfJson(shelfId, async (owner) => ({ books: await loadLibrary(owner.id) }));
}
