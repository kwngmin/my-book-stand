import { Fragment, createElement, type ReactNode } from "react";
import type { Locale } from "./locales";
import type { ko } from "./messages/ko";

export type Korean = typeof ko;
export type MessageKey = keyof Korean;

/** 수에 따라 달라지는 글(영어). {count} 가 1 이면 one */
export interface Plural {
  one: string;
  other: string;
}
export type Messages = Record<MessageKey, string | Plural>;

/** 글 안의 {이름} 들 */
export type Names<S> = S extends `${string}{${infer Name}}${infer Rest}` ? Name | Names<Rest> : never;
type Vars<K extends MessageKey, V> = [Names<Korean[K]>] extends [never]
  ? []
  : [vars: Record<Names<Korean[K]>, V>];

export interface Translate {
  <K extends MessageKey>(key: K, ...vars: Vars<K, string | number>): string;
  /** 글 사이에 링크나 굵은 글자를 끼운다 */
  rich: <K extends MessageKey>(key: K, ...vars: Vars<K, ReactNode>) => ReactNode;
}

/** 문구의 키만 넘길 때(입력 검사의 오류 글). 없는 키는 타입 오류가 난다 */
export const key = (name: MessageKey) => name;

type AnyVars = Record<string, ReactNode>;

export function createTranslate(messages: Messages): Translate {
  const parts = (key: MessageKey, vars: AnyVars = {}) => {
    const message = messages[key];
    const text = typeof message === "string" ? message : message[vars.count === 1 ? "one" : "other"];
    // 홀수 번째가 {이름} 이다
    return text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? (vars[part] ?? "") : part));
  };
  const t = (key: MessageKey, vars?: AnyVars) => parts(key, vars).join("");
  const rich = (key: MessageKey, vars?: AnyVars) =>
    parts(key, vars).map((part, i) => createElement(Fragment, { key: i }, part));
  return Object.assign(t, { rich }) as Translate;
}

/** YYYY-MM-DD 의 달과 날. 그 언어의 적는 법을 따른다 */
export const monthAndDay = (locale: Locale, date: string) =>
  new Intl.DateTimeFormat(locale, { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(date));
