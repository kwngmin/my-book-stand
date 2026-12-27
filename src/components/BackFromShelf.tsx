"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useT } from "@/i18n/client";
import { BackIcon } from "./icons";
import { leaveShelf } from "./leave-shelf";

/**
 * 이웃의 책장에서 연도 버튼 왼쪽의 뒤로 가기. 화살표의 왼쪽 끝을 로고(16px)에 맞춘다.
 * 보이는 높이는 40px, 누르는 자리는 touch-bar 가 48px 로 넓힌다. 자리가 모자라면 안의 이름이 줄어든다
 */
export function BackFromShelf({
  signedIn,
  children,
}: {
  signedIn: boolean;
  /** 이웃의 이름. 저장한 이웃일 때만 있다 */
  children?: ReactNode;
}) {
  const t = useT();
  const router = useRouter();
  return (
    <button
      type="button"
      data-back
      title={t("common.back")}
      onClick={() => leaveShelf((href) => router.push(href), signedIn ? "/friends" : "/")}
      className="touch-bar flex h-[40px] min-w-[40px] shrink-[9999] touch-manipulation items-center rounded-full px-[8px] select-none [--icon-button:40px] hover:bg-accent"
    >
      <BackIcon className="shrink-0" />
      <span className="sr-only">{t("common.back")}</span>
      {children}
    </button>
  );
}
