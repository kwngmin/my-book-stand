"use client";

import { useT } from "@/i18n/client";

/** 둘러보기의 제목과 베타 딱지 */
export function ExploreTitle() {
  const t = useT();
  return (
    <>
      {t("nav.friends")}{" "}
      <span
        data-beta
        className="ml-0.5 inline-block rounded-md bg-brown px-1.5 align-[0.1em] text-xs leading-[1.6] font-bold text-black"
      >
        {t("nav.beta")}
      </span>
    </>
  );
}
