/** 고를 수 있는 언어. 이름은 그 언어로 적는다. 값은 html 의 lang 으로도 쓴다 */
export const LOCALES = [
  { value: "ko", label: "한국어" },
  { value: "en", label: "English" },
  { value: "zh-Hans", label: "简体中文" },
  { value: "zh-Hant", label: "繁體中文" },
  { value: "ja", label: "日本語" },
] as const;

export type Locale = (typeof LOCALES)[number]["value"];

/** 고르지 않은 사람에게 보일 언어. 브라우저의 언어는 보지 않는다 */
export const DEFAULT_LOCALE: Locale = "ko";

/** 고른 언어를 기억하는 쿠키 */
export const LOCALE_COOKIE = "lang";

export const isLocale = (value: unknown): value is Locale => LOCALES.some((locale) => locale.value === value);
