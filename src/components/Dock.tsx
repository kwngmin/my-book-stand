"use client";

import { LibraryBig } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { YearBar } from "./YearBar";

/** 화면 맨 아래의 틀. 휴대폰의 홈 막대 자리를 비워 둔다 */
export function DockFrame({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <nav aria-label={label} className="shrink-0 border-t bg-floor pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex h-14 w-fit max-w-full items-center low:h-11">{children}</div>
    </nav>
  );
}

interface DockProps {
  years: number[];
  /** 라이브러리를 보는 중이면 null */
  selected: number | null;
  onLibrary: () => void;
  onSelect: (year: number) => void;
  onIntent: (year: number) => void;
}

/** 라이브러리와 연도. 연도가 많으면 라이브러리는 그대로 두고 연도만 옆으로 민다 */
export function Dock({ years, selected, onLibrary, onSelect, onIntent }: DockProps) {
  const inLibrary = selected === null;
  return (
    <DockFrame label="책장 메뉴">
      <button
        type="button"
        aria-pressed={inLibrary}
        onClick={onLibrary}
        className={cn(
          "ml-3 flex h-9 shrink-0 low:h-8 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold text-muted-foreground hover:bg-accent",
          inLibrary && "bg-foreground text-background hover:bg-foreground",
        )}
      >
        <LibraryBig className="size-4" aria-hidden />
        라이브러리
      </button>
      {years.length > 0 && <span aria-hidden className="ml-3 h-5 w-px shrink-0 bg-border" />}
      <YearBar years={years} selected={selected} onSelect={onSelect} onIntent={onIntent} />
    </DockFrame>
  );
}
