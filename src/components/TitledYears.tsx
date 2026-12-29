import type { ReactNode } from "react";
import { barTitle } from "@/features/bookshelf/bar-button";
import { cn } from "@/lib/utils";
import { BoneLine, Pulse, SkeletonGroup } from "./Loading";

/**
 * 연도를 고르는 화면(독서기록부 · 어워드)의 앱바 아래 줄. 화면 이름이 서고 연도는 아래의 줄(YearBar)에서 고른다.
 * 휴대폰에서는 그 자리에 연도 버튼만 두고 화면 이름은 낭독기에만 들린다.
 * 연도를 아직 모르면(children 이 없으면) 그 글자가 설 자리에 막대를 둔다
 */
export function TitledYears({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex h-full min-w-0 flex-1 items-center">
      <h1 className={cn(barTitle, "phone:sr-only")}>{title}</h1>
      <div className="hidden h-full items-center phone:flex">
        {children ?? (
          <SkeletonGroup className="pl-[12px]">
            <Pulse index={0}>
              <BoneLine width="3.3em" height={14} className="bar-title" />
            </Pulse>
          </SkeletonGroup>
        )}
      </div>
    </div>
  );
}
