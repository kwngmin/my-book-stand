import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { supabaseSecretKey } from "@/lib/env";
import { supabasePublicEnv } from "./env";

/** 요청마다 새로 만드는 인증 전용 클라이언트. 데이터는 Prisma 로만 읽고 쓴다. */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  // Supabase 가 만들어지며 지금 시각을 읽는다. 미리 받기(prefetch)로 그릴 때는 여기서 멈춘다
  await io();
  const { url, key } = supabasePublicEnv();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Component 에서는 쿠키를 쓸 수 없다. 세션 갱신은 proxy.ts 가 맡는다.
        }
      },
    },
  });
}

/** 탈퇴 전용 관리자 클라이언트. 다른 곳에서 쓰지 않는다. */
export function createSupabaseAdminClient() {
  return createClient(supabasePublicEnv().url, supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
