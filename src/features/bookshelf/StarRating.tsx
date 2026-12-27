"use client";

import { useState, type CSSProperties } from "react";
import { StarIcon } from "@/components/icons";
import { useT } from "@/i18n/client";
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
  /** 없으면 보기만 한다. 준 별만 그리고, 없으면 글로 적는다 */
  onRate?: (rating: number | null) => void;
  /** 목록보기의 별(30px). 아니면 둘레에서 정한 --star · --star-hit 크기로 그린다 */
  compact?: boolean;
}

/** 1점 단위 5점 만점. 같은 점수를 다시 누르면 지운다 */
export function StarRating({ title, value, onRate, compact = false }: StarRatingProps) {
  const t = useT();
  /** 방금 준 점수. 효과가 끝나면 null */
  const [burst, setBurst] = useState<{ rating: number; id: number } | null>(null);
  const icon = (n: number) => (
    <StarIcon
      filled
      className={cn(
        compact ? "h-auto w-[30px] max-w-full" : "size-(--star)",
        n <= (value ?? 0) ? "text-gold" : "text-star-off",
      )}
    />
  );
  if (!onRate) {
    // 별이든 글이든 줄의 높이가 같아, 책을 넘겨도 아래가 움직이지 않는다
    const line = cn("flex items-center", compact ? "h-10" : "h-(--star-hit) justify-center");
    if (!value)
      return (
        <p
          data-unrated
          className={cn(
            line,
            "text-muted-foreground",
            compact ? "text-[13px]" : "text-[length:var(--meta,15px)]",
          )}
        >
          {t("rating.none")}
        </p>
      );
    return (
      <div
        role="img"
        aria-label={t("rating.outOf", { rating: value })}
        className={cn(line, "gap-0.5", compact && "-ml-[5px]")}
      >
        {STARS.slice(0, value).map((n) => (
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
      aria-label={t("rating.for", { title })}
      // 첫 별의 왼쪽 끝을 제목 글자에 맞춘다. 좁아져 버튼의 폭이 줄면 별 옆의 여백도 준다
      className={cn(
        "flex",
        compact && "-ml-[10px] max-[372px]:-ml-[9px] max-[340px]:-ml-[5px] max-[300px]:-ml-[4px]",
      )}
    >
      {STARS.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={value === n}
          aria-label={t(value === n ? "rating.clear" : "rating.give", { rating: n })}
          onClick={() => rate(n)}
          className={cn(
            // 누르는 자리는 48px, 목록보기에서는 별을 모으느라 폭이 40px 이다. 자리가 모자라면 폭만 줄고, 높이는 누를 것이 없는 쪽으로 넘친다
            "relative isolate grid min-w-0 shrink place-items-center after:absolute after:inset-x-0 after:h-12",
            "before:absolute before:inset-y-0 before:left-1/2 before:-z-1 before:aspect-square before:-translate-x-1/2 before:rounded-full hover:before:bg-accent",
            compact ? "h-[40px] w-[40px] after:top-0" : "h-(--star-hit) w-12 after:bottom-0",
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
