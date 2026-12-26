"use client";

import { CalendarPlus, LibraryBig } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SourceNote } from "./SourceNote";
import { YearBar } from "./YearBar";

/** 이용자가 의견을 보낼 곳. 누구에게나 보인다 */
const CONTACT_EMAIL = "kwngmink@gmail.com";

interface DockFrameProps {
  label: string;
  /** 아직 모르면(불러오는 중) 출처 자리만 비워 둔다 */
  demo?: boolean;
  children?: ReactNode;
}

/** 화면 맨 아래의 틀. 메뉴 아래에 책 정보의 출처를 적고, 휴대폰의 홈 막대와 카메라 자리를 비워 둔다 */
export function DockFrame({ label, demo, children }: DockFrameProps) {
  return (
    <div className="shrink-0 border-t bg-floor pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]">
      <nav aria-label={label} className="flex h-14 items-center low:h-11">
        {children}
      </nav>
      <footer className="flex h-6 items-start justify-between gap-4 px-4 whitespace-nowrap">
        {demo !== undefined && (
          <>
            <SourceNote demo={demo} />
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="-mx-2 -mt-1 px-2 py-1 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              문의하기
            </a>
          </>
        )}
      </footer>
    </div>
  );
}

interface DockProps {
  years: number[];
  /** 라이브러리를 보는 중이면 null */
  selected: number | null;
  demo: boolean;
  onLibrary: () => void;
  onSelect: (year: number) => void;
  onIntent: (year: number) => void;
  /** 책장 주인에게만 있다 */
  onAddYear?: () => void;
}

/** 라이브러리와 연도. 연도가 많으면 양 끝 버튼은 그대로 두고 연도만 옆으로 민다 */
export function Dock({ years, selected, demo, onLibrary, onSelect, onIntent, onAddYear }: DockProps) {
  const inLibrary = selected === null;
  return (
    <DockFrame label="책장 메뉴" demo={demo}>
      <button
        type="button"
        aria-label="라이브러리"
        aria-current={inLibrary ? "page" : undefined}
        title="라이브러리"
        onClick={onLibrary}
        className={cn(
          "ml-3 grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent low:size-8",
          inLibrary && "bg-foreground text-background hover:bg-foreground",
        )}
      >
        <LibraryBig className="size-5" aria-hidden />
      </button>
      {years.length > 0 && <span aria-hidden className="ml-2 h-5 w-px shrink-0 bg-border" />}
      <YearBar years={years} selected={selected} onSelect={onSelect} onIntent={onIntent} />
      {onAddYear && (
        <button
          type="button"
          aria-label="연도 추가"
          title="연도 추가"
          onClick={onAddYear}
          className="mr-3 grid size-10 shrink-0 place-items-center rounded-full border border-dashed border-input text-muted-foreground hover:bg-accent hover:text-foreground low:size-8"
        >
          <CalendarPlus className="size-5" aria-hidden />
        </button>
      )}
    </DockFrame>
  );
}
