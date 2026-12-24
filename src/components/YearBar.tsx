"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface YearBarProps {
  years: number[];
  selected: number;
  onSelect: (year: number) => void;
  /** 누르기 직전에 미리 받아 두게 한다 */
  onIntent?: (year: number) => void;
}

/** 연도 고르기. 많으면 가로로 밀어 본다 */
export function YearBar({ years, selected, onSelect, onIntent }: YearBarProps) {
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const button = list?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (!list || !button) return;
    list.scrollTo({ left: button.offsetLeft - (list.clientWidth - button.offsetWidth) / 2 });
  }, [selected]);

  return (
    <div
      ref={listRef}
      role="group"
      aria-label="연도"
      className="relative flex h-14 shrink-0 low:h-11 items-center gap-2 overflow-x-auto bg-floor px-4 [scrollbar-width:none]"
    >
      {years.map((year) => (
        <button
          key={year}
          type="button"
          aria-pressed={year === selected}
          onClick={() => onSelect(year)}
          onPointerEnter={() => onIntent?.(year)}
          onFocus={() => onIntent?.(year)}
          className={cn(
            "h-9 shrink-0 low:h-8 rounded-full border border-input px-4 text-sm font-semibold text-muted-foreground tabular-nums first:ml-auto last:mr-auto hover:bg-accent",
            year === selected && "border-foreground bg-foreground text-background hover:bg-foreground",
          )}
        >
          {year}
        </button>
      ))}
    </div>
  );
}
