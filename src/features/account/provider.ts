const PROVIDERS = ["kakao", "naver", "google", "apple"] as const;

export type LoginProvider = (typeof PROVIDERS)[number];

/** Supabase 가 알려 준 소셜 로그인(app_metadata.provider). 직접 등록한 곳은 앞에 custom: 이 붙는다. 모르는 값이면 null */
export function providerOf(given: unknown): LoginProvider | null {
  if (typeof given !== "string") return null;
  const name = given.replace(/^custom:/, "");
  return PROVIDERS.find((each) => each === name) ?? null;
}
