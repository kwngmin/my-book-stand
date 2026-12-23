import type { ReactNode } from "react";
import { DemoBadge } from "./DemoBadge";

/** 화면 높이에 꼭 맞춘 틀. 아주 낮은 화면(가로로 든 휴대폰)에서만 페이지가 스크롤된다 */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background md:h-dvh md:min-h-[560px] [@media(min-height:560px)]:h-dvh">
      <DemoBadge />
      {children}
    </div>
  );
}
