import { redirect } from "next/navigation";
import { nicknameFrom } from "@/features/account/nickname";
import { getRepository } from "@/lib/repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * 소셜 로그인에서 돌아오는 곳. 처음 온 사용자의 프로필과 책장 주소를 만든다.
 * 닉네임이 없는 사람은 카카오 닉네임으로 채운다. 닉네임은 본인에게만 보인다
 */
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  if (!code) redirect("/login?error=1");

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    console.error("로그인 코드를 바꾸지 못했습니다", error.code);
    redirect("/login?error=1");
  }
  const profile = await (
    await getRepository()
  ).ensureProfile(data.user.id, nicknameFrom(data.user.user_metadata.name));
  redirect(`/s/${profile.publicId}`);
}
