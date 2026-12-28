import { DEMO_COOKIE } from "@/features/demo/session";

/** Supabase 의 로그인 쿠키. 길면 .0 · .1 로 나뉜다 */
const LOGIN_COOKIE = /^sb-.+-auth-token(\.\d+)?$/;

/** 로그인한 적이 있어 보이는지. 확인하지 않은 값이라 생김새를 고를 때만 쓴다 */
export const hasLoginCookie = (cookies: readonly { name: string }[]) =>
  cookies.some(({ name }) => name === DEMO_COOKIE || LOGIN_COOKIE.test(name));
