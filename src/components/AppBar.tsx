"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { LanguagePicker } from "./LanguagePicker";

/** 글자만 있는 로고. 라이트에서 Book 은 책 추가 버튼의 바탕과 같은 색이다. 본문 글꼴로 쓴다. 그림(app/icon.svg)은 파비콘에만 둔다 */
function Logo() {
  return (
    <span className="flex h-[20px] items-center text-[17px] leading-none font-extrabold tracking-[-0.03em]">
      My<span className="text-gold light:text-primary-container">Book</span>Standard
    </span>
  );
}

/**
 * 아직 다듬는 중인 서비스임을 알린다. 아주 좁은 화면에서는 로고의 오른쪽 어깨에 얹는다.
 * 옆에 두면 닉네임이 한 글자도 남지 않거나 버튼이 화면 밖으로 밀린다
 */
function BetaBadge() {
  const t = useT();
  return (
    <span
      data-beta
      className="shrink-0 rounded-full border border-gold/50 px-1.5 text-[11px] leading-4 font-semibold whitespace-nowrap text-gold max-[372px]:absolute max-[372px]:-top-px max-[372px]:right-0 max-[372px]:px-1 max-[372px]:text-[10px] max-[372px]:leading-[10px]"
    >
      {t("app.beta")}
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
        className="relative flex min-w-6 shrink-0 items-center gap-1.5 rounded-sm py-[8px] max-[372px]:py-[10px]"
      >
        <Logo />
        <BetaBadge />
      </Link>
      <div className={cn("ml-auto flex min-w-0 items-center gap-1", languageOnly && "-mr-1")}>
        {(children || languageOnly) && <LanguagePicker />}
        {children}
      </div>
    </header>
  );
}
