"use client";

import { AddYearIcon } from "./icons";
import { YearBar } from "./YearBar";

interface YearRailProps {
  years: number[];
  selected: number;
  onSelect: (year: number) => void;
  onIntent: (year: number) => void;
  /** 책장 주인에게만 있다 */
  onAddYear?: () => void;
}

/** 책장 위 왼쪽의 연도와 연도 추가. 많으면 함께 옆으로 민다 */
export function YearRail({ onAddYear, ...bar }: YearRailProps) {
  return (
    <YearBar {...bar}>
      {onAddYear && (
        <button
          type="button"
          aria-label="연도 추가"
          title="연도 추가"
          onClick={onAddYear}
          className="touch-bar grid size-(--icon-button) shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <AddYearIcon />
        </button>
      )}
    </YearBar>
  );
}
