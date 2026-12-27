import "server-only";
import { NextResponse } from "next/server";
import { getT } from "@/i18n/server";
import type { Profile } from "@/lib/repository/types";
import { getViewer } from "./viewer";

/** 한 사람의 기록이 담긴 응답은 어디에도 남기지 않는다 */
const headers = { "Cache-Control": "private, no-store" };

/**
 * 독서기록부와 서재의 API 가 모두 지나는 문. 로그인한 본인의 책장일 때만 load 를 부른다.
 * 로그인하지 않았거나, 남의 것이거나, 없는 주소면 모두 같은 404 다. 저장소에서 찾아보지 않아 걸리는 시간도 같다
 */
export async function ownShelfJson(shelfId: string, load: (owner: Profile) => Promise<object | null>) {
  const viewer = await getViewer();
  const body = viewer?.publicId === shelfId ? await load(viewer) : null;
  if (body) return NextResponse.json(body, { headers });
  return NextResponse.json({ message: (await getT())("shelf.notFound") }, { status: 404, headers });
}
