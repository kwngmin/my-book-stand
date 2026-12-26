"use server";

import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { isLocale, LOCALE_COOKIE } from "./locales";

/**
 * 고른 언어를 기억하고, 같은 응답에 보던 화면을 그 언어로 다시 그려 보낸다.
 * 브라우저가 스스로 만든 쿠키는 Safari 가 이레 만에 지우므로 서버가 만든다
 */
export async function chooseLanguage(locale: unknown): Promise<boolean> {
  if (!isLocale(locale)) return false;
  (await cookies()).set(LOCALE_COOKIE, locale, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.VERCEL !== undefined,
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  refresh();
  return true;
}
