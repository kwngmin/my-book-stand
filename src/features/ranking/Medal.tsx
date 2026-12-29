import { star } from "@/components/icon-paths";
import { COOKIE_9 } from "@/components/material-shapes";
import { cn } from "@/lib/utils";
import { topMedal } from "./rank-layout";

/** 판과 안쪽 무늬. 금 · 은 · 동 */
const METALS = [
  ["#e9c46a", "#8a6a1c"],
  ["#cfd4da", "#6b737c"],
  ["#d8925f", "#7a431d"],
] as const;

/** 1 · 2 · 3위 카드의 오른쪽 위에 거는 메달. 몇 위인지는 옆에 글로 있다 */
export function Medal({ rank }: { rank: number }) {
  const metal = METALS[rank - 1];
  if (!metal) return null;
  const [face, line] = metal;
  return (
    <span aria-hidden data-flow data-medal={rank} className={cn(topMedal(rank === 1), "pointer-events-none")}>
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
        <circle cx="24" cy="24" r="16" fill="none" stroke={line} strokeWidth="1.5" />
        {/* 숫자 대신 돋을새김한 별. 960 짜리 그림을 26 으로 줄여 가운데에 둔다 */}
        <path d={star.filled} transform="translate(11 37) scale(0.02708)" fill={line} />
      </svg>
    </span>
  );
}
