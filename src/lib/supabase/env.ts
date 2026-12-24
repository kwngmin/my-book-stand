// 브라우저에서도 읽는 값이라 NEXT_PUBLIC_ 이름을 그대로 적는다(빌드할 때 값으로 바뀐다).
export function supabasePublicEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key)
    throw new Error("환경 변수 NEXT_PUBLIC_SUPABASE_URL · NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY 가 없습니다");
  return { url, key };
}
