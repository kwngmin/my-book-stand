"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

interface YearBarProps {
  years: number[];
  /** 고른 연도가 없으면 null(라이브러리를 보는 중) */
  selected: number | null;
  onSelect: (year: number) => void;
  /** 누르기 직전에 미리 받아 두게 한다 */
  onIntent?: (year: number) => void;
}

/** 연도 고르기. 많으면 가로로 밀어 본다 */
export function YearBar({ years, selected, onSelect, onIntent }: YearBarProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const shown = useRef(false);
  const order = years.join();

  // 고른 연도가 가려져 있을 때만 가운데로 데려온다
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const reveal = (behavior: ScrollBehavior) => {
      const button = list.querySelector<HTMLElement>("[aria-pressed=true]");
      if (!button) return;
      const { offsetLeft: left, offsetWidth: width } = button;
      if (left >= list.scrollLeft && left + width <= list.scrollLeft + list.clientWidth) return;
      list.scrollTo({ left: left - (list.clientWidth - width) / 2, behavior });
    };
    const still = !shown.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reveal(still ? "instant" : "smooth");
    shown.current = true;

    let { clientWidth } = list;
    const observer = new ResizeObserver(() => {
      if (list.clientWidth === clientWidth) return;
      clientWidth = list.clientWidth;
      reveal("instant");
    });
    observer.observe(list);
    return () => observer.disconnect();
  }, [selected, order]);

  return (
    <div
      ref={listRef}
      role="group"
      aria-label="연도"
      className="relative flex h-full min-w-0 items-center gap-2 overflow-x-auto overscroll-x-contain px-3 [scrollbar-width:none]"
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
            // 높이는 양옆의 아이콘 버튼(Dock)과 같다
            "h-10 shrink-0 rounded-full border border-input px-4.5 text-base font-semibold low:h-8 low:px-4 low:text-sm text-muted-foreground tabular-nums hover:bg-accent",
            year === selected && "border-foreground bg-foreground text-background hover:bg-foreground",
          )}
        >
          {year}
        </button>
      ))}
    </div>
  );
}
