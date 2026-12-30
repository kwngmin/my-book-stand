import type { ComponentProps } from "react";

/** 여러 줄 가운데 하나를 고르는 줄. 누르는 높이는 48px 부터다. role=radiogroup 안에 둔다 */
export function RadioRow({ children, ...props }: Omit<ComponentProps<"input">, "type" | "className">) {
  return (
    <label className="flex min-h-12 cursor-pointer touch-manipulation items-center gap-4 px-4 py-2 text-base wrap-anywhere -outline-offset-2 outline-focus select-none hover:bg-accent active:bg-accent has-checked:font-semibold has-focus-visible:outline-(length:--focus-width) phone:px-5 [&:lang(ko)]:break-keep">
      {/* 테두리와 점은 색이 아니라 모양으로도 고른 것을 알린다 */}
      <input {...props} type="radio" className="peer sr-only" />
      <span
        aria-hidden
        className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-muted-foreground peer-checked:border-gold peer-checked:*:scale-100"
      >
        <span className="size-2.5 scale-0 rounded-full bg-gold transition-[scale] duration-150 motion-reduce:transition-none" />
      </span>
      {children}
    </label>
  );
}
