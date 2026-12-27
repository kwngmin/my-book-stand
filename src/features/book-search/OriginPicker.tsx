import type { Ref } from "react";
import { CheckIcon } from "@/components/icons";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import type { BookOrigin } from "../books/types";

const ORIGINS = [
  ["BOOK", "add.korean"],
  ["FOREIGN", "add.foreign"],
] as const;

interface OriginPickerProps {
  ref: Ref<HTMLDivElement>;
  origin: BookOrigin;
  onChange: (origin: BookOrigin) => void;
}

/** 국내와 외국 중 하나를 고른다. Material 3 의 segmented button 처럼 고른 쪽을 채우고 체크를 붙인다 */
export function OriginPicker({ ref, origin, onChange }: OriginPickerProps) {
  const t = useT();
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t("add.origin")}
      // 넓은 창에서는 폭을 다 채우지 않는다. 가로로 든 휴대폰은 검색창 옆의 한 칸을 채운다
      className="grid min-w-0 grid-cols-2 rounded-full border border-input sm:max-w-[320px] [@media(max-height:480px)]:max-w-none"
    >
      {ORIGINS.map(([value, label], i) => {
        const selected = value === origin;
        return (
          <button
            key={value}
            type="button"
            data-origin={value}
            aria-pressed={selected}
            // 초점을 가져오지 않아 자판이 그대로 있다
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChange(value)}
            // 좁은 휴대폰에서는 여백을 줄여 긴 이름도 한 줄에 둔다
            className={cn(
              "flex min-h-[38px] touch-target touch-manipulation items-center justify-center gap-2 px-3 text-sm max-[371px]:gap-1 max-[371px]:px-2 font-medium -outline-offset-4",
              i === 0 ? "rounded-l-full" : "rounded-r-full border-l border-input",
              selected
                ? "bg-tonal-active text-foreground"
                : "text-muted-foreground active:bg-tonal pointer-fine:hover:bg-tonal",
            )}
          >
            {/* 고르지 않은 쪽도 자리를 비워 두어 글자가 움직이지 않는다 */}
            <CheckIcon className={cn("size-[18px] shrink-0", !selected && "invisible")} />
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}
