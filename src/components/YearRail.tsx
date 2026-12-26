"use client";

import { AddYearIcon } from "./icons";
import styles from "./toolbar.module.css";
import { YearBar } from "./YearBar";

interface YearRailProps {
  years: number[];
  selected: number;
  /** 라이브러리를 보는 중 */
  hidden: boolean;
  onSelect: (year: number) => void;
  onIntent: (year: number) => void;
  /** 책장 주인에게만 있다 */
  onAddYear?: () => void;
}

/** 홈에서 툴바 위에 놓이는 연도 줄. 연도가 많으면 추가 버튼은 그대로 두고 연도만 옆으로 민다 */
export function YearRail({ years, selected, hidden, onSelect, onIntent, onAddYear }: YearRailProps) {
  return (
    <div className={styles.rail} data-hidden={hidden ? "" : undefined}>
      <YearBar years={years} selected={selected} onSelect={onSelect} onIntent={onIntent} />
      {onAddYear && (
        <button
          type="button"
          aria-label="연도 추가"
          title="연도 추가"
          onClick={onAddYear}
          className="grid size-(--rail-button) shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <AddYearIcon />
        </button>
      )}
    </div>
  );
}
