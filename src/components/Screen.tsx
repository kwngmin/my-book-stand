import { Suspense, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DemoBadge } from "./DemoBadge";

/** 화면 높이에 꼭 맞춘 틀. 내용이 다 들어가지 못할 만큼 낮은 화면에서만 페이지가 스크롤된다 */
export function Screen({
  children,
  grow = false,
}: {
  children: ReactNode;
  /** 내용이 화면보다 길면 틀도 함께 늘어난다(로그인 화면) */
  grow?: boolean;
}) {
  return (
    <div className={cn("flex flex-col bg-background", grow ? "min-h-dvh" : "h-dvh")}>
      <Suspense>
        <DemoBadge />
      </Suspense>
      {children}
    </div>
  );
}
