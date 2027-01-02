import type { CSSProperties } from "react";
import { StarIcon } from "@/components/icons";
import { DOT_COLORS } from "@/features/bookshelf/StarRating";
import { cn } from "@/lib/utils";
import styles from "./star-demo.module.css";

/** 시범에서 누르는 별 */
const PRESSED = 4;
/** 마지막 별에서 터지는 빛 조각. 작은 별은 멀리, 점은 가까이 간다. 창의 제목과 버튼에는 닿지 않는 거리다 */
const SPARKS = Array.from({ length: 10 }, (_, i) => ({
  isStar: i % 2 === 0,
  style: {
    "--angle": `${i * 36}deg`,
    "--reach": `${i % 2 ? -22 : -28}px`,
    color: DOT_COLORS[i % DOT_COLORS.length],
  } as CSSProperties,
}));

/** 검지로 누르는 손. 48 짜리 그림이고 손가락 끝은 (18.5, 2.5) 다 */
const Hand = () => (
  <svg viewBox="0 0 48 48">
    <path
      className={styles.hand}
      d="M15 6a3.5 3.5 0 0 1 7 0v12.6a3.2 3.2 0 0 1 6.3.8 3.2 3.2 0 0 1 6.3 1 3.1 3.1 0 0 1 6.1 1V31c0 8-5 13-12.5 13h-3.7c-4.8 0-8-2-10.5-6L5.7 28.5c-1.2-2-.7-4.3 1-5.3 1.8-1 3.9-.5 5.2 1.3L15 28.5z"
    />
    <path className={styles.creases} d="M22 19v5.5M28.3 20v5M34.6 21v4.5" />
  </svg>
);

/**
 * 별을 누르는 시범. 별점 입력(StarRating)을 꼭 덮는 자리에 겹쳐 그리기만 한다. 입력의 값은 건드리지 않고, 누르는 것을 막지 않고,
 * 낭독기에도 읽히지 않는다. 두 번 되풀이하고 빈 별로 끝난다. stopped 면 바로 비운다.
 * 움직이는 것은 모두 SVG 를 담은 상자다. SVG 의 안쪽을 움직이면 사파리가 프레임마다 다시 그린다
 */
export function StarDemo({ stopped }: { stopped: boolean }) {
  return (
    <div aria-hidden data-star-demo data-stopped={stopped ? "" : undefined} className={styles.demo}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={styles.place}>
          {n <= PRESSED && (
            <span className={styles.star} style={{ "--i": n - 1 } as CSSProperties}>
              <StarIcon filled className={cn("size-(--star)", "star-on")} />
            </span>
          )}
          {n === PRESSED && (
            <span className={styles.touch}>
              <span className={styles.ring} />
              {SPARKS.map(({ isStar, style }, i) => (
                <span key={i} className={styles.spark} style={style}>
                  {isStar ? <StarIcon filled /> : <span className={styles.dot} />}
                </span>
              ))}
              <span className={styles.ripple} />
              <span className={cn(styles.ripple, styles.second)} />
              <span className={styles.finger}>
                <Hand />
              </span>
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
