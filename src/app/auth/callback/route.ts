import { redirect } from "next/navigation";
import { kakaoNickname, nicknameOf } from "@/features/account/nickname";
import { getRepository } from "@/lib/repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** 소셜 로그인에서 돌아오는 곳. 처음 온 사용자의 프로필과 책장 주소를 만든다 */
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  if (!code) redirect("/login?error=1");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("로그인 코드를 바꾸지 못했습니다", error.code);
    redirect("/login?error=1");
  }
  const repository = await getRepository();
  const nickname = kakaoNickname(data.user.user_metadata);
  const profile = await repository.ensureProfile(data.user.id, nickname);
  // 전에는 받지 못한 닉네임을 이번에 받았다
  if (nickname && nicknameOf(profile) === null) await repository.setDisplayName(profile.id, nickname);
  redirect(`/s/${profile.publicId}`);
}
