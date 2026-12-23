"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5] as const;

interface StarRatingProps {
  title: string;
  value: number | null;
  /** 없으면 보기만 한다 */
  onRate?: (rating: number | null) => void;
  compact?: boolean;
}

/** 1점 단위 5점 만점. 같은 점수를 다시 누르면 지운다 */
export function StarRating({ title, value, onRate, compact = false }: StarRatingProps) {
  const icon = (n: number) => (
    <Star
      aria-hidden
      className={cn(
        compact ? "size-4" : "size-6",
        n <= (value ?? 0) ? "fill-gold text-gold" : "text-[#8f8577]",
      )}
      strokeWidth={1.5}
    />
  );
  if (!onRate) {
    return (
      <div
        role="img"
        aria-label={value ? `5점 만점에 ${value}점` : "평점 없음"}
        className="flex h-8 items-center gap-0.5"
      >
        {STARS.map((n) => (
          <span key={n}>{icon(n)}</span>
        ))}
      </div>
    );
  }
  return (
    <div role="group" aria-label={`${title} 평점`} className="flex">
      {STARS.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          aria-label={value === n ? `${n}점, 다시 누르면 지움` : `${n}점`}
          onClick={() => onRate(value === n ? null : n)}
          className={cn(
            "grid place-items-center rounded-full hover:bg-accent",
            compact ? "size-7" : "size-9",
          )}
        >
          {icon(n)}
        </button>
      ))}
    </div>
  );
}
