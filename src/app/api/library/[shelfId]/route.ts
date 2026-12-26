import { NextResponse } from "next/server";
import { loadLibrary } from "@/features/bookshelf/shelf-data";
import { getT } from "@/i18n/server";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";

/** 라이브러리가 받아 가는 그 책장의 모든 책. 책장처럼 누구나 볼 수 있다 */
export async function GET(_request: Request, { params }: { params: Promise<{ shelfId: string }> }) {
  const { shelfId } = await params;
  const profile = isPublicId(shelfId) ? await (await getRepository()).findProfileByPublicId(shelfId) : null;
  if (!profile) return NextResponse.json({ message: (await getT())("shelf.notFound") }, { status: 404 });
  return NextResponse.json(
    { books: await loadLibrary(profile.id) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
