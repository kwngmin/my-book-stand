import type { ReactNode } from "react";
import { BoneLine, Pulse, SkeletonGroup } from "./Loading";

/**
 * 앱바 아래 줄의 왼쪽이 연도 버튼뿐인 화면(독서기록부 · 어워드). 화면 이름은 낭독기에만 들린다.
 * 연도를 아직 모르면(children 이 없으면) 그 글자가 설 자리에 막대를 둔다
 */
export function TitledYears({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex h-full min-w-0 flex-1 items-center">
      <h1 className="sr-only">{title}</h1>
      {children ?? (
        <SkeletonGroup className="pl-[12px]">
          <Pulse index={0}>
            <BoneLine width="3.3em" height={18} className="bar-title" />
          </Pulse>
        </SkeletonGroup>
      )}
    </div>
  );
}
