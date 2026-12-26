"use client";

import { useT } from "@/i18n/client";
import type { BookInfo } from "./types";

type Titled = Pick<BookInfo, "title"> & Partial<Pick<BookInfo, "status">>;

/** 예스24가 준 제목은 번역하지 않는다. 받지 못한 책의 자리에 적는 안내글만 고른 언어로 쓴다 */
export function useBookTitle() {
  const t = useT();
  return {
    titleOf: ({ title, status }: Titled) =>
      status === "pending" || status === "missing" ? t(`book.${status}`) : title,
    /** 제목을 적는 곳의 lang. 한자의 모양과 낭독기의 발음이 언어마다 다르다 */
    langOf: ({ status }: Titled) => (status === "pending" || status === "missing" ? undefined : "ko"),
  };
}
