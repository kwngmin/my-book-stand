"use client";

import { createContext, use, type ReactNode } from "react";
import type { Locale } from "./locales";
import {
  createTranslate,
  type Korean,
  type MessageKey,
  type Messages,
  type Names,
  type Translate,
} from "./translate";

const I18nContext = createContext<{ locale: Locale; t: Translate } | null>(null);

/** 서버가 고른 언어의 글만 넘겨 받는다. 언어를 바꾸면 새 글이 와서 화면은 그대로 두고 글자만 바뀐다 */
export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: ReactNode;
}) {
  return <I18nContext value={{ locale, t: createTranslate(messages) }}>{children}</I18nContext>;
}

function useI18n() {
  const i18n = use(I18nContext);
  if (!i18n) throw new Error("I18nProvider 안에서만 쓴다");
  return i18n;
}

export const useT = () => useI18n().t;
export const useLocale = () => useI18n().locale;

type TProps<K extends MessageKey> = { k: K } & Record<Names<Korean[K]>, string | number>;

/**
 * 서버 컴포넌트에 글을 넣는다. 서버에서 글자로 만들지 않아야, 가려진 채 남아 있는 화면의 글도 언어를 바꿀 때 함께 바뀐다
 */
export function T<K extends MessageKey>({ k, ...vars }: TProps<K>) {
  const t = useT() as (key: MessageKey, vars: object) => string;
  return t(k, vars);
}
