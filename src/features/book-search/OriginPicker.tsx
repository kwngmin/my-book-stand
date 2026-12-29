import type { Ref } from "react";
import { connectedButton, connectedGroup } from "@/components/connected-button";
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

/** 국내와 외국 중 하나를 고른다 */
export function OriginPicker({ ref, origin, onChange }: OriginPickerProps) {
  const t = useT();
  return (
    <div ref={ref} role="group" aria-label={t("add.origin")} className={connectedGroup}>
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
            // 좁은 휴대폰에서는 여백을 줄여 제목과 한 줄에 둔다
            className={cn(
              connectedButton({ selected, first: i === 0, last: i === ORIGINS.length - 1 }),
              "max-[359px]:px-[12px] max-[319px]:px-[6px]",
            )}
          >
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}
