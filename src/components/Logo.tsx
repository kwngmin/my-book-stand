import { cn } from "@/lib/utils";

/** 글자만 있는 로고. 본문 글꼴로 쓴다. 그림(app/icon.svg)은 파비콘에만 둔다 */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex h-[20px] items-center text-[17px] leading-none font-extrabold tracking-[-0.03em]",
        className,
      )}
    >
      My<span className="text-gold">Book</span>Standard
    </span>
  );
}
