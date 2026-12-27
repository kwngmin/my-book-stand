import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE } from "@/features/demo/session";
import { isDemoMode } from "@/lib/demo";
import { supabasePublicEnv } from "@/lib/supabase/env";

/**
 * 만료된 로그인 토큰을 새로 받아 요청과 응답 쿠키에 함께 싣는다.
 * 로그인하지 않은 사람이 독서기록부를 열면 화면의 틀을 그리기 전에 로그인 화면으로 보낸다.
 * 접근 권한은 여기서 정하지 않는다. 책장 화면과 API 가 저마다 본인인지 다시 확인한다
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (isDemoMode()) return request.cookies.has(DEMO_COOKIE) ? response : gate(request, response);

  const { url, key } = supabasePublicEnv();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });
  // createServerClient 와 getClaims 사이에 다른 코드를 두지 않는다(세션이 풀리는 원인이 된다)
  const { data } = await supabase.auth.getClaims();
  return data ? response : gate(request, response);
}

/** 서버 동작(POST)은 그대로 보내 로그인이 필요하다는 답을 받게 한다 */
function gate(request: NextRequest, response: NextResponse) {
  if (request.method === "POST" || !request.nextUrl.pathname.startsWith("/s/")) return response;
  // 보던 주소를 넘기지 않는다. 로그인하면 늘 제 독서기록부로 간다
  const login = request.nextUrl.clone();
  login.pathname = "/login";
  login.search = "";
  const redirect = NextResponse.redirect(login);
  redirect.headers.set("Cache-Control", "private, no-store");
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|fonts/|favicon.ico|icon|demo-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
