import type { ReactNode } from "react";
import { barTitle } from "@/features/bookshelf/bar-button";
import bars from "@/features/bookshelf/bookshelf.module.css";
import { cn } from "@/lib/utils";
import { KeptScroll } from "./KeptScroll";

/** 제목 한 줄과 그 아래에서 스크롤되는 내용(더 보기). 자리는 내 서재와 같다 */
export function TitledScreen({
  title,
  busy,
  plainTitle = false,
  children,
}: {
  title: ReactNode;
  /** 위의 줄이 화면의 제목이 아닐 때(돌아가는 링크) */
  plainTitle?: boolean;
  busy?: boolean;
  children?: ReactNode;
}) {
  const Title = plainTitle ? "p" : "h1";
  return (
    <main className="relative min-h-0 flex-1 overflow-hidden" aria-busy={busy}>
      <div className={bars.bar}>
        <Title data-slide="full" className={cn(barTitle, "flex-1")}>
          {title}
        </Title>
      </div>
      <KeptScroll className={cn(bars.underBar, "overflow-y-auto overscroll-contain")}>
        <div data-slide="half" className="mx-auto max-w-2xl px-4 pb-8">
          {children}
        </div>
      </KeptScroll>
    </main>
  );
}
