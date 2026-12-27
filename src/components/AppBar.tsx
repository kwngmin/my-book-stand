"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { LanguagePicker } from "./LanguagePicker";

/** 글자만 있는 로고. 본문 글꼴로 쓴다. 그림(app/icon.svg)은 파비콘과 로그인 화면에만 둔다 */
function Logo() {
  return (
    <span className="flex h-[20px] items-center text-[17px] leading-none font-extrabold tracking-[-0.03em]">
      My<span className="text-gold">Book</span>Standard
    </span>
  );
}

/** 화면 맨 위. 왼쪽은 로고, 오른쪽은 언어 버튼과 프로필 버튼. 버튼이 아직 오지 않았으면 언어 버튼도 함께 기다린다 */
export function AppBar({
  children,
  languageOnly = false,
}: {
  children?: ReactNode;
  /** 소개 화면. 언어 버튼만 로그인 화면과 같은 자리에 둔다 */
  languageOnly?: boolean;
}) {
  const t = useT();
  return (
    <header className="relative z-[4] flex h-(--app-bar) shrink-0 items-center gap-2 bg-background pr-2 pl-[16px]">
      <Link
        href="/"
        prefetch={false}
        aria-label={t("app.home")}
        className="min-w-6 shrink-0 rounded-sm py-[8px]"
      >
        <Logo />
      </Link>
      <div className={cn("ml-auto flex min-w-0 items-center gap-1", languageOnly && "-mr-1")}>
        {(children || languageOnly) && <LanguagePicker />}
        {children}
      </div>
    </header>
  );
}
