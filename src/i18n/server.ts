import "server-only";
import { cookies } from "next/headers";
import { cache } from "react";
import type { z } from "zod";
import { INQUIRY_MAX } from "@/features/inquiry/limits";
import { NICKNAME_MAX, RESERVED_NAME } from "@/features/account/nickname";
import { MAX_BOOKS_PER_YEAR, MIN_YEAR } from "@/features/bookshelf/limits";
import { MEMO_MAX } from "@/features/bookshelf/memo";
import { FRIEND_MEMO_MAX } from "@/features/friends/limits";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, type Locale } from "./locales";
import { ko } from "./messages/ko";
import { createTranslate, type MessageKey, type Messages, type Translate } from "./translate";

/** 다섯 언어를 모두 아는 곳은 서버뿐이다. 브라우저에는 고른 언어의 글만 보낸다 */
const LOADERS: Record<Locale, () => Promise<Messages>> = {
  ko: async () => ko,
  en: async () => (await import("./messages/en")).en,
  "zh-Hans": async () => (await import("./messages/zh-Hans")).zhHans,
  "zh-Hant": async () => (await import("./messages/zh-Hant")).zhHant,
  ja: async () => (await import("./messages/ja")).ja,
};

/** 보는 사람이 고른 언어. 요청의 쿠키를 읽으므로 이 값에 따라 달라지는 것은 캐시('use cache')에 담을 수 없다 */
export const getLocale = cache(async (): Promise<Locale> => {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(chosen) ? chosen : DEFAULT_LOCALE;
});

export const getMessages = async (): Promise<Messages> => LOADERS[await getLocale()]();

export const getT = cache(async (): Promise<Translate> => createTranslate(await getMessages()));

/** 입력을 검사하는 글에 들어가는 상한들 */
const LIMITS = {
  minYear: MIN_YEAR,
  maxBooks: MAX_BOOKS_PER_YEAR,
  memoMax: MEMO_MAX,
  inquiryMax: INQUIRY_MAX,
  friendMemoMax: FRIEND_MEMO_MAX,
  nicknameMax: NICKNAME_MAX,
  reservedName: RESERVED_NAME,
};

/** 검사(zod)의 오류 글에는 문구의 키를 적는다. 여기서 고른 언어의 글로 바꾼다 */
export async function issueMessage(error: z.ZodError, fallback: MessageKey = "error.input"): Promise<string> {
  const key = error.issues[0]?.message ?? "";
  const t = (await getT()) as (key: MessageKey, vars: typeof LIMITS) => string;
  return t(key in ko ? (key as MessageKey) : fallback, LIMITS);
}
