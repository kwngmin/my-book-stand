import { NextResponse } from "next/server";
import { currentYear, MIN_YEAR } from "@/features/bookshelf/limits";
import { loadShelfYear, loadShelfYears } from "@/features/bookshelf/shelf-data";
import type { ShelfResponse } from "@/features/bookshelf/types";
import { getT } from "@/i18n/server";
import { getViewer } from "@/lib/auth/viewer";
import { isPublicId } from "@/lib/public-id";
import { getRepository } from "@/lib/repository";

/** 연도를 바꿀 때 책장 화면이 받아 가는 한 연도의 책. 화면에 이미 보이는 값만 담는다 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shelfId: string; year: string }> },
) {
  const { shelfId, year: rawYear } = await params;
  const year = Number(rawYear);
  const valid = isPublicId(shelfId) && Number.isInteger(year) && year >= MIN_YEAR && year <= currentYear();
  const profile = valid ? await (await getRepository()).findProfileByPublicId(shelfId) : null;
  if (!profile) return NextResponse.json({ message: (await getT())("shelf.notFound") }, { status: 404 });

  const viewer = await getViewer();
  const isOwner = viewer?.id === profile.id;
  const [shelf, { years, counts }] = await Promise.all([
    loadShelfYear(profile.id, year, isOwner),
    loadShelfYears(profile, isOwner),
  ]);
  return NextResponse.json({ ...shelf, years, counts } satisfies ShelfResponse, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
