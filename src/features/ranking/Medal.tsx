import { COOKIE_9 } from "@/components/material-shapes";
import { cn } from "@/lib/utils";

/** 판과 안쪽 선. 금 · 은 · 동 */
const METALS = [
  ["#e9c46a", "#8a6a1c"],
  ["#cfd4da", "#6b737c"],
  ["#d8925f", "#7a431d"],
] as const;

/** 1 · 2 · 3위 표지의 오른쪽 위 귀퉁이에 거는 메달. 어두운 테두리가 있어 밝은 표지에서도 또렷하다. 순위는 옆에 글로도 있다 */
export function Medal({ rank, className }: { rank: number; className?: string }) {
  const metal = METALS[rank - 1];
  if (!metal) return null;
  const [face, line] = metal;
  return (
    <span
      aria-hidden
      data-medal={rank}
      className={cn(
        "pointer-events-none grid size-[36px] place-items-center text-[16px] leading-none font-extrabold text-background tabular-nums md:size-[44px] md:text-[20px]",
        rank === 1 && "size-[40px] text-[18px] md:size-[48px] md:text-[22px]",
        className,
      )}
    >
      <svg viewBox="0 0 48 48" className="absolute inset-0 size-full overflow-visible">
        {/* 모양은 48 안에서 여백을 두고 그려져 있어 1.42배로 채운다 */}
        <path
          d={COOKIE_9}
          transform="translate(24 24) scale(1.42) translate(-24 -24)"
          fill={face}
          stroke="var(--background)"
          strokeWidth="4"
          vectorEffect="non-scaling-stroke"
          paintOrder="stroke"
        />
        <circle cx="24" cy="24" r="16" fill="none" stroke={line} strokeWidth="1.25" />
      </svg>
      <span className="relative">{rank}</span>
    </span>
  );
}
