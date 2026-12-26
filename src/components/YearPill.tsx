import { cn } from "@/lib/utils";
import { OlderIcon } from "./icons";

/** 연도를 고르는 버튼의 생김새. 책장 위와 책 꽂기 창이 함께 쓴다. 투명한 테두리는 고대비 모드에서만 드러난다 */
export const yearPill =
  "h-[40px] rounded-full border border-transparent bg-accent pr-[34px] pl-[14px] text-base font-semibold whitespace-nowrap tabular-nums";

/** 버튼 오른쪽 안의 아래 화살표. relative 인 상자 안에 둔다 */
export function YearPillArrow({ className }: { className?: string }) {
  return (
    <OlderIcon
      className={cn(
        "pointer-events-none absolute top-1/2 right-[9px] size-[20px] -translate-y-1/2",
        className,
      )}
    />
  );
}
