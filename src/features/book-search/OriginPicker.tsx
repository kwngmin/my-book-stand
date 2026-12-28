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

/**
 * 국내와 외국 중 하나를 고른다. Material 3 Expressive 의 connected button group(xsmall)이다: 높이 32px, 사이 2px,
 * 바깥 모서리는 높이의 절반, 안쪽은 8px, 고르면 다 둥글어지고 누르는 동안에는 안쪽이 4px 이 된다.
 * 바깥을 9999px 로 쓰면 CSS 가 네 모서리를 함께 줄여 안쪽의 8px 이 사라진다
 */
export function OriginPicker({ ref, origin, onChange }: OriginPickerProps) {
  const t = useT();
  return (
    <div
      ref={ref}
      role="group"
      aria-label={t("add.origin")}
      // 내용만큼만 차지하고 줄의 오른쪽 끝에 선다
      className="ml-auto flex shrink-0 gap-[2px]"
    >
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
            // 누르는 자리는 48px. 좁은 휴대폰에서는 여백을 줄여 긴 이름도 한 줄에 둔다
            className={cn(
              "flex h-[32px] touch-target touch-manipulation items-center justify-center gap-1 rounded-[16px] px-2.5 text-[13px] whitespace-nowrap max-[371px]:px-2 font-medium select-none focus-visible:z-10",
              // 모서리와 색만 바뀌어 옆의 것을 밀지 않는다
              "transition-[border-radius,background-color,color] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none",
              i === 0
                ? "active:rounded-r-[4px] data-pressed:rounded-r-[4px]"
                : "active:rounded-l-[4px] data-pressed:rounded-l-[4px]",
              selected
                ? "bg-(--selected) text-(--selected-ink)"
                : cn(
                    "bg-tonal text-foreground active:bg-tonal-active pointer-fine:hover:bg-tonal-active",
                    i === 0 ? "rounded-r-[8px]" : "rounded-l-[8px]",
                  ),
            )}
          >
            {/* 고르지 않은 쪽도 자리를 비워 두어 글자가 움직이지 않는다 */}
            <CheckIcon className={cn("size-[16px] shrink-0", !selected && "invisible")} />
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}
