"use client";

import { useT } from "@/i18n/client";

/** 둘러보기의 제목과 베타 딱지 */
export function ExploreTitle() {
  const t = useT();
  return (
    <span className="flex items-center gap-2">
      <span className="truncate">{t("nav.friends")}</span>{" "}
      <span
        data-beta
        className="shrink-0 rounded-md bg-brown px-1.5 text-xs leading-[1.6] font-bold text-black"
      >
        {t("nav.beta")}
      </span>
    </span>
  );
}
