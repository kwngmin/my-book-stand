import type { Ref } from "react";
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

/**
 * 국내와 외국 중 하나를 고른다. Material 3 Expressive 의 connected button group(small)이다: 높이 40px, 사이 2px,
 * 바깥 모서리는 높이의 절반, 안쪽은 8px, 고르면 다 둥글어지고 누르는 동안에는 안쪽이 4px 이 된다.
 * 바깥을 9999px 로 쓰면 CSS 가 네 모서리를 함께 줄여 안쪽의 8px 이 사라진다
 */
export function OriginPicker({ ref, origin, onChange }: OriginPickerProps) {
  const t = useT();
  return (
    <div ref={ref} role="group" aria-label={t("add.origin")} className="flex shrink-0 gap-[2px]">
      {ORIGINS.map(([value, label], i) => {
        const selected = value === origin;
        return (
          <button
            key={value}
            type="button"
            data-origin={value}
            data-press
            aria-pressed={selected}
            // 초점을 가져오지 않아 자판이 그대로 있다
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onChange(value)}
            // 글자는 label large(14px, 500), 좌우 여백은 16px. 누르는 자리는 48px. 좁은 휴대폰에서는 여백을 줄여 제목과 한 줄에 둔다
            className={cn(
              "flex h-[40px] min-w-[48px] touch-target touch-manipulation items-center justify-center rounded-[20px] px-[16px] text-[14px] leading-[20px] font-medium tracking-[0.1px] whitespace-nowrap max-[359px]:px-[12px] max-[319px]:px-[6px] select-none focus-visible:z-10",
              // 모서리와 색만 바뀌어 옆의 것을 밀지 않는다
              "transition-[border-radius,background-color,color] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
              i === 0
                ? "active:rounded-r-[4px] data-pressed:rounded-r-[4px]"
                : "active:rounded-l-[4px] data-pressed:rounded-l-[4px]",
              selected
                ? // 고대비 모드에서는 배경색이 사라지므로 시스템의 고른 색을 쓴다
                  "bg-(--selected) text-(--selected-ink) forced-colors:bg-[Highlight] forced-colors:text-[HighlightText] forced-colors:forced-color-adjust-none"
                : cn(
                    "bg-tonal text-foreground active:bg-tonal-active pointer-fine:hover:bg-tonal-active",
                    i === 0 ? "rounded-r-[8px]" : "rounded-l-[8px]",
                  ),
            )}
          >
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}
