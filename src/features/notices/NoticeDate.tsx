"use client";

import { useLocale } from "@/i18n/client";

/** 공지를 쓴 날(한국 시간). 적는 법은 고른 언어를 따른다 */
export function NoticeDate({ at, className }: { at: string; className?: string }) {
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "Asia/Seoul" });
  return (
    <time dateTime={at} className={className}>
      {date.format(new Date(at))}
    </time>
  );
}
