import Link from "next/link";
import type { ReactNode } from "react";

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
      <span className="text-[17px] leading-none font-extrabold tracking-[-0.03em]">
        My<span className="text-gold">Book</span>Stand
      </span>
    </span>
  );
}

/** 화면 맨 위. 왼쪽은 로고, 오른쪽은 화면마다 다른 버튼 */
export function AppBar({ children }: { children?: ReactNode }) {
  return (
    <header className="relative z-[4] flex h-(--app-bar) shrink-0 items-center justify-between gap-2 bg-background pr-2 pl-[16px]">
      <Link
        href="/"
        prefetch={false}
        aria-label="MyBookStand 처음으로"
        className="min-w-6 shrink-0 rounded-sm py-[8px]"
      >
        <Logo />
      </Link>
      <div className="flex min-w-0 items-center gap-1">{children}</div>
    </header>
  );
}
