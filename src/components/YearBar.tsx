"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface YearBarProps {
  years: number[];
  selected: number;
  onSelect: (year: number) => void;
  /** 누르기 직전에 미리 받아 두게 한다 */
  onIntent?: (year: number) => void;
  /** 연도 뒤에 붙어 함께 밀리는 것 */
  children?: ReactNode;
}

/** 연도 고르기. 많으면 가로로 밀어 본다 */
export function YearBar({ years, selected, onSelect, onIntent, children }: YearBarProps) {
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
      // 흐려진 끝에 걸친 것도 가려진 것으로 본다
      if (left - 4 >= list.scrollLeft && left + width + 4 <= list.scrollLeft + list.clientWidth) return;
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

  // 더 밀어 볼 것이 있는 쪽의 끝을 흐린다
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const mark = () => {
      list.toggleAttribute("data-before", list.scrollLeft > 1);
      list.toggleAttribute("data-after", list.scrollLeft + list.clientWidth < list.scrollWidth - 1);
    };
    mark();
    const observer = new ResizeObserver(mark);
    observer.observe(list);
    list.addEventListener("scroll", mark, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", mark);
    };
  }, [order]);

  return (
    <div
      ref={listRef}
      role="group"
      aria-label="연도"
      className="year-bar relative flex h-full min-w-0 items-center gap-2 overflow-x-auto overscroll-x-contain px-2 [scrollbar-width:none]"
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
            // 글자를 크게 해도 줄의 높이를 넘지 않는다
            "h-[40px] shrink-0 rounded-full border border-input px-[18px] text-[min(1rem,22px)] font-semibold text-muted-foreground tabular-nums hover:bg-accent",
            year === selected && "border-foreground bg-foreground text-background hover:bg-foreground",
          )}
        >
          {year}
        </button>
      ))}
      {children}
    </div>
  );
}
