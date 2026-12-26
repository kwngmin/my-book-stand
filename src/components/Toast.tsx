import { cn } from "@/lib/utils";

/** 잠깐 떴다 사라지는 한 줄 알림. 자리는 둘레에서 정한다 */
export function Toast({ text, className }: { text: string; className?: string }) {
  return (
    <p
      role="status"
      className={cn(
        "pointer-events-none absolute inset-x-4 z-10 mx-auto w-fit rounded-lg bg-foreground px-4 py-2 text-center text-sm font-medium text-background transition-opacity",
        !text && "opacity-0",
        className,
      )}
    >
      {text}
    </p>
  );
}
