"use client";

import { useState, type CSSProperties } from "react";
import { StarIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import styles from "./star-rating.module.css";

const STARS = [1, 2, 3, 4, 5] as const;
const DOT_COLORS = ["var(--gold)", "#fff3cf", "#e07a5f"];
const DOTS = Array.from({ length: 10 }, (_, i) => ({
  "--angle": `${i * 36}deg`,
  "--reach": `${i % 2 ? -32 : -44}px`,
  "--dot": DOT_COLORS[i % DOT_COLORS.length],
}));

interface StarRatingProps {
  title: string;
  value: number | null;
  /** 없으면 보기만 한다 */
  onRate?: (rating: number | null) => void;
  /** 아니면 둘레에서 정한 --star · --star-hit 크기로 그린다 */
  compact?: boolean;
}

/** 1점 단위 5점 만점. 같은 점수를 다시 누르면 지운다 */
export function StarRating({ title, value, onRate, compact = false }: StarRatingProps) {
  /** 방금 준 점수. 효과가 끝나면 null */
  const [burst, setBurst] = useState<{ rating: number; id: number } | null>(null);
  const icon = (n: number) => (
    <StarIcon
      filled={n <= (value ?? 0)}
      className={cn(
        compact ? "size-[20px]" : "size-(--star)",
        n <= (value ?? 0) ? "text-gold" : "text-[#8f8577]",
      )}
    />
  );
  if (!onRate) {
    return (
      <div
        role="img"
        aria-label={value ? `5점 만점에 ${value}점` : "평점 없음"}
        className={cn("flex items-center gap-0.5", compact ? "h-10" : "h-(--star-hit)")}
      >
        {STARS.map((n) => (
          <span key={n}>{icon(n)}</span>
        ))}
      </div>
    );
  }
  const rate = (n: number) => {
    const rating = value === n ? null : n;
    setBurst((last) => (rating === null ? null : { rating, id: (last?.id ?? 0) + 1 }));
    onRate(rating);
  };
  return (
    <div
      role="group"
      aria-label={`${title} 평점`}
      className={cn("flex", compact && "-ml-2.5 max-[372px]:-ml-1.5 max-[300px]:-ml-1")}
    >
      {STARS.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          aria-label={value === n ? `${n}점, 다시 누르면 지움` : `${n}점`}
          onClick={() => rate(n)}
          className={cn(
            "relative grid place-items-center rounded-full hover:bg-accent",
            compact ? "h-[40px] w-[40px] min-w-0 shrink" : "size-(--star-hit)",
          )}
        >
          <span
            key={burst ? burst.id : "still"}
            className={cn(burst && n <= burst.rating && styles.pop)}
            style={burst ? { animationDelay: `${(burst.rating - n) * 25}ms` } : undefined}
          >
            {icon(n)}
          </span>
          {burst?.rating === n && (
            <span key={`burst-${burst.id}`} className={styles.burst} data-burst aria-hidden>
              {DOTS.map((dot) => (
                <span key={dot["--angle"]} className={styles.dot} style={dot as CSSProperties} />
              ))}
              <span className={styles.ring} onAnimationEnd={() => setBurst(null)} />
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
