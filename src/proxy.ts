import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isDemoMode } from "@/lib/demo";
import { supabasePublicEnv } from "@/lib/supabase/env";

/** 만료된 로그인 토큰을 새로 받아 요청과 응답 쿠키에 함께 싣는다. 접근 권한은 여기서 판단하지 않는다 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (isDemoMode()) return response;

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
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|fonts/|favicon.ico|icon|demo-image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
