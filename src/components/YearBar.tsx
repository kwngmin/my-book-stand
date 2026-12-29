"use client";

import bars from "@/features/bookshelf/bookshelf.module.css";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { connectedButton, connectedGroup } from "./connected-button";
import { EarlyPress } from "./EarlyPress";
import { Bone, Pulse, SkeletonGroup } from "./Loading";

interface YearBarProps {
  /** 고를 수 있는 연도. 최근 연도부터 */
  years: readonly number[];
  selected: number;
  /** 내 서재에 가려진 중인지. 자리는 그대로 두고 감춘다 */
  hidden?: boolean;
  onSelect: (year: number) => void;
  /** 누르기 직전에 미리 받아 두게 한다 */
  onIntent?: (year: number) => void;
}

/**
 * 휴대폰이 아닌 화면의 아래(출처 바로 위)에서 연도를 고르는 줄. 기록부와 어워드가 함께 쓴다. 가운데에 나열하고 스크롤하지 않는다.
 * 휴대폰에서는 위의 연도 버튼(YearSelect)이 이 일을 한다
 */
export function YearBar({ years, selected, hidden, onSelect, onIntent }: YearBarProps) {
  const t = useT();
  /** 스크립트가 붙기 전에 누른 것. 마지막에 누른 연도로 한 번만 옮긴다 */
  const selectEarly = (pressed: string[]) => {
    const year = Number(pressed.at(-1));
    if (year) onSelect(year);
  };
  return (
    <div className={bars.yearBar} data-hidden={hidden ? "" : undefined}>
      <div
        data-slide="half"
        role="group"
        aria-label={t("year.title")}
        data-year-bar
        className={connectedGroup}
      >
        <EarlyPress opensNothing onEarlyPress={selectEarly}>
          {(type) =>
            years.map((year, i) => (
              <button
                key={year}
                type={type}
                name="press"
                value={year}
                data-press
                aria-pressed={year === selected}
                onClick={() => onSelect(year)}
                onPointerEnter={() => onIntent?.(year)}
                onFocus={() => onIntent?.(year)}
                className={cn(
                  "tabular-nums",
                  connectedButton({
                    selected: year === selected,
                    first: i === 0,
                    last: i === years.length - 1,
                  }),
                )}
              >
                {t("year.value", { year })}
              </button>
            ))
          }
        </EarlyPress>
      </div>
    </div>
  );
}

/** 연도를 아직 모를 때. 늘 나오는 해의 수(올해부터 2024년까지)만큼 세워 둔다 */
export const YearBarSkeleton = () => (
  <div data-slide="half" className={bars.yearBar}>
    <SkeletonGroup className={connectedGroup}>
      {[0, 1, 2].map((i) => (
        <Pulse key={i} index={i}>
          <Bone className="h-[40px] w-[78px] rounded-[20px]!" />
        </Pulse>
      ))}
    </SkeletonGroup>
  </div>
);
