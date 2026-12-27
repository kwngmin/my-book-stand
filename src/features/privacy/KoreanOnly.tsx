"use client";

import { useLocale, useT } from "@/i18n/client";

/** 한국어가 아닌 언어로 보는 사람에게 본문이 한국어뿐임을 알린다 */
export function KoreanOnly() {
  const t = useT();
  return useLocale() === "ko" ? null : (
    <p className="pt-4 text-sm text-muted-foreground">{t("privacy.koreanOnly")}</p>
  );
}
