import { cn } from "@/lib/utils";
import { DropDownIcon } from "./icons";

/**
 * 연도를 고르는 버튼의 생김새. 책장 · 어워드 위와 책 꽂기 창이 함께 쓴다. 크기는 부르는 쪽이 정한다.
 * 투명한 테두리는 고대비 모드에서만 드러난다.
 * 배경은 마우스를 올리거나(손가락은 빼고) 누르는 동안, 목록이 열려 있는 동안에만 나온다
 */
export const yearPill = "state-layer rounded-full border border-transparent whitespace-nowrap tabular-nums";

/** 버튼 오른쪽 안의 아래 화살표. relative 인 상자 안에 둔다 */
export function YearPillArrow({ className }: { className?: string }) {
  return (
    <DropDownIcon
      className={cn(
        "pointer-events-none absolute top-1/2 right-[9px] size-[20px] -translate-y-1/2",
        className,
      )}
    />
  );
}
