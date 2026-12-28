import { cookies } from "next/headers";
import { isColorMode, MODE_COOKIE, MODE_MAX_AGE } from "@/components/color-mode";

/**
 * 고른 화면 모드의 쿠키를 서버가 다시 만든다(까닭은 color-mode.ts 의 saveMode).
 * 서버 동작으로 하면 응답에 화면을 다시 그려 보내므로 따로 둔다. 다음에 브라우저가 덮어쓸 수 있게 httpOnly 로 두지 않는다
 */
export async function POST(request: Request) {
  const mode = await request.text();
  if (!isColorMode(mode)) return new Response(null, { status: 400 });
  (await cookies()).set(MODE_COOKIE, mode, {
    sameSite: "lax",
    secure: process.env.VERCEL !== undefined,
    path: "/",
    maxAge: MODE_MAX_AGE,
  });
  return new Response(null, { status: 204 });
}
