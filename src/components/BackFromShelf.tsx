"use client";

import { useRouter } from "next/navigation";
import { useT } from "@/i18n/client";
import { BackIcon } from "./icons";
import { leaveShelf } from "./leave-shelf";

/** 이웃의 책장 앱바 왼쪽의 뒤로 가기. 보이는 크기는 40px, 누르는 자리는 48px */
export function BackFromShelf({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  const router = useRouter();
  return (
    <button
      type="button"
      data-back
      aria-label={t("common.back")}
      title={t("common.back")}
      onClick={() => leaveShelf((href) => router.push(href), signedIn ? "/friends" : "/")}
      className="-ml-2 grid size-10 shrink-0 touch-target place-items-center rounded-full hover:bg-accent"
    >
      <BackIcon />
    </button>
  );
}
