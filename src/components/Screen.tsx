import { Suspense, type ReactNode } from "react";
import { DemoBadge } from "./DemoBadge";

/** 화면 높이에 꼭 맞춘 틀. 내용이 다 들어가지 못할 만큼 낮은 화면에서만 페이지가 스크롤된다 */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh flex-col bg-background">
      <Suspense>
        <DemoBadge />
      </Suspense>
      {children}
    </div>
  );
}
