import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth/viewer";

/** 지금 로그인한 사람의 책장 주소. 받아 둔 화면을 보이는 브라우저가 보는 사람이 바뀌었는지 묻는다 */
export async function GET() {
  const viewer = await getViewer();
  return NextResponse.json(
    { shelf: viewer?.publicId ?? null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
