"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { LanguagePicker } from "./LanguagePicker";

/** 글자 로고. 본문 글꼴로 쓰고, 책 세 권과 선반만 그림으로 둔다 */
function Logo() {
  return (
    <span className="flex items-center gap-[8px]">
      <svg viewBox="0 0 20 20" className="size-[20px]" aria-hidden>
        <rect x="2.5" y="5" width="3.5" height="11" fill="var(--gold)" />
        <rect x="7" y="2" width="6" height="14" fill="currentColor" />
        <rect x="14" y="6" width="3.5" height="10" fill="#c8553d" />
        <rect x="1" y="16.5" width="18" height="1.5" fill="var(--muted-foreground)" />
      </svg>
      <span data-wordmark className="text-[17px] leading-none font-extrabold tracking-[-0.03em]">
        My<span className="text-gold">Book</span>Stand
      </span>
    </span>
  );
}

/** 화면 맨 위. 왼쪽은 로고, 오른쪽은 언어 버튼과 화면마다 다른 버튼. 버튼이 아직 오지 않았으면 언어 버튼도 함께 기다린다 */
export function AppBar({
  children,
  friend,
  languageOnly = false,
}: {
  children?: ReactNode;
  /** 친구의 책장이면 로고 옆에 친구의 이름 */
  friend?: ReactNode;
  /** 소개 화면. 언어 버튼만 로그인 화면과 같은 자리에 둔다 */
  languageOnly?: boolean;
}) {
  const t = useT();
  return (
    <header className="relative z-[4] flex h-(--app-bar) shrink-0 items-center justify-between gap-2 bg-background pr-2 pl-[16px]">
      <Link
        href="/"
        prefetch={false}
        aria-label={t("app.home")}
        className="min-w-6 shrink-0 rounded-sm py-[8px]"
      >
        <Logo />
      </Link>
      {friend}
      <div className={cn("flex min-w-0 items-center gap-1", languageOnly && "-mr-1")}>
        {(children || languageOnly) && <LanguagePicker />}
        {children}
      </div>
    </header>
  );
}
