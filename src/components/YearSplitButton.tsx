import type { ComponentProps, ReactNode } from "react";
import { YearSelect } from "@/components/YearSelect";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Material 3 의 split button 처럼 둘 사이를 2px 띄우고, 바깥 모서리는 둥글게, 맞닿는 모서리는 4px 로 둔다.
 * 마우스를 올리거나 누르면 12px, 목록이 열려 있으면 연도 쪽이 다 둥글어진다.
 * 바깥 모서리를 9999px 로 쓰면 CSS 가 네 모서리를 함께 줄여 안쪽의 4px 이 사라지므로 높이의 절반을 쓴다
 */
const half =
  "relative h-auto min-h-[48px] py-2 text-base whitespace-normal focus-visible:z-10 active:not-aria-[haspopup]:translate-y-0";
const yearHalf =
  "rounded-l-[24px] rounded-r-[4px] pr-[36px] pl-[20px] tabular-nums whitespace-nowrap active:rounded-r-[12px] aria-expanded:rounded-r-[24px] pointer-fine:hover:not-aria-expanded:rounded-r-[12px]";
/** 오른쪽의 추가 버튼(Button 이나 Link)의 className */
export const addHalf = cn(
  half,
  "min-w-0 flex-1 gap-2 rounded-l-[4px] rounded-r-[24px] px-[16px] active:rounded-l-[12px] pointer-fine:hover:rounded-l-[12px]",
);

interface YearSplitButtonProps extends Omit<ComponentProps<typeof YearSelect>, "look" | "stacked"> {
  /** 둘을 묶은 이름 */
  label: string;
  /** 연도 쪽의 생김새 */
  variant?: "default" | "tonal";
  yearClassName?: string;
  /** 오른쪽의 추가 버튼. addHalf 를 입힌다 */
  children: ReactNode;
}

/** 왼쪽에서 연도를 고르고 오른쪽에서 추가한다. 어워드의 책 창과 책 추가 창이 함께 쓴다 */
export function YearSplitButton({
  label,
  variant = "default",
  yearClassName,
  children,
  ...year
}: YearSplitButtonProps) {
  return (
    <div role="group" aria-label={label} className="flex gap-[2px]">
      <YearSelect
        {...year}
        stacked
        look={{
          button: cn(buttonVariants({ variant }), half, yearHalf, yearClassName),
          arrow: "right-[10px] size-[24px]",
          align: 0,
        }}
      />
      {children}
    </div>
  );
}
