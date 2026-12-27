"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { LanguagePicker } from "./LanguagePicker";

/** 글자 로고. 본문 글꼴로 쓰고, 책 세 권과 선반만 그림으로 둔다. 버튼이 하나 더 있으면 아주 좁은 휴대폰에서는 그림만 남긴다 */
function Logo({ tight }: { tight: boolean }) {
  return (
    <span className="flex items-center gap-[8px]">
      <svg viewBox="0 0 20 20" className="size-[20px]" aria-hidden>
        <rect x="2.5" y="5" width="3.5" height="11" fill="var(--gold)" />
        <rect x="7" y="2" width="6" height="14" fill="currentColor" />
        <rect x="14" y="6" width="3.5" height="10" fill="#c8553d" />
        <rect x="1" y="16.5" width="18" height="1.5" fill="var(--muted-foreground)" />
      </svg>
      <span
        data-wordmark
        className={cn(
          "text-[17px] leading-none font-extrabold tracking-[-0.03em]",
          tight && "max-[359px]:hidden",
        )}
      >
        My<span className="text-gold">Book</span>Stand
      </span>
    </span>
  );
}

/** 화면 맨 위. 왼쪽은 로고(이웃의 책장이면 그 앞에 뒤로 가기), 오른쪽은 언어 버튼과 화면마다 다른 버튼. 버튼이 아직 오지 않았으면 언어 버튼도 함께 기다린다 */
export function AppBar({
  children,
  back,
  action,
  friend,
  languageOnly = false,
}: {
  children?: ReactNode;
  /** 로고 앞의 뒤로 가기 */
  back?: ReactNode;
  /** 이 화면에서 하는 일. 언어와 프로필 버튼의 자리를 지키려고 그 왼쪽에 둔다 */
  action?: ReactNode;
  /** 이웃의 책장이면 로고 옆에 이웃의 이름 */
  friend?: ReactNode;
  /** 소개 화면. 언어 버튼만 로그인 화면과 같은 자리에 둔다 */
  languageOnly?: boolean;
}) {
  const t = useT();
  return (
    <header className="relative z-[4] flex h-(--app-bar) shrink-0 items-center gap-2 bg-background pr-2 pl-[16px]">
      {back}
      <Link
        href="/"
        data-home
        prefetch={false}
        aria-label={t("app.home")}
        className="min-w-6 shrink-0 rounded-sm py-[8px]"
      >
        <Logo tight={Boolean(back || action)} />
      </Link>
      {friend}
      <div className={cn("ml-auto flex min-w-0 items-center gap-1", languageOnly && "-mr-1")}>
        {action}
        {(children || languageOnly) && <LanguagePicker />}
        {children}
      </div>
    </header>
  );
}
