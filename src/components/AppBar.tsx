"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { LanguagePicker } from "./LanguagePicker";
import { Logo } from "./Logo";

/**
 * 아직 다듬는 중인 서비스임을 알린다. 아주 좁은 화면에서는 로고의 오른쪽 어깨에 얹는다.
 * 옆에 두면 닉네임이 몇 글자 남지 않는다
 */
function BetaBadge() {
  const t = useT();
  return (
    <span
      data-beta
      className="shrink-0 rounded-full border border-gold/50 px-1.5 text-[12px] leading-4 font-semibold whitespace-nowrap text-gold max-[359px]:absolute max-[359px]:top-0 max-[359px]:right-0 max-[359px]:leading-[11px]"
    >
      {t("app.beta")}
    </span>
  );
}

/** 화면 맨 위. 왼쪽은 로고, 오른쪽은 프로필 버튼과, 휴대폰이 아니면 그 왼쪽의 언어 · 화면모드 버튼 */
export function AppBar({
  children,
  languageOnly = false,
}: {
  children?: ReactNode;
  /** 소개 화면. 프로필 메뉴가 없어 언어 버튼을 로그인 화면과 같은 자리에 둔다 */
  languageOnly?: boolean;
}) {
  const t = useT();
  return (
    <header
      className={cn(
        "relative z-[4] flex h-(--app-bar) shrink-0 items-center gap-2 bg-background pr-2 pl-[16px]",
        // 넓은 화면에서는 프로필 버튼의 오른쪽 끝도 콘텐츠의 끝(16px)에 맞춘다
        !languageOnly && "pr-[16px] phone:pr-2",
      )}
    >
      <Link
        href="/"
        prefetch={false}
        data-slide="full"
        aria-label={t("app.home")}
        className="relative flex min-w-6 shrink-0 items-center gap-1.5 rounded-sm py-[8px] max-[359px]:py-[12px]"
      >
        <Logo />
        <BetaBadge />
      </Link>
      <div className={cn("ml-auto flex min-w-0", languageOnly && "-mr-1")}>
        {languageOnly && <LanguagePicker />}
        {children}
      </div>
    </header>
  );
}
