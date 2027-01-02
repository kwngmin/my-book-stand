import type { CSSProperties } from "react";
import { StarIcon, TouchIcon } from "@/components/icons";
import { cn } from "@/lib/utils";
import styles from "./star-demo.module.css";

/** 시범에서 누르는 별 */
const PRESSED = 4;

/**
 * 별을 누르는 시범. 별점 입력(StarRating)을 꼭 덮는 자리에 겹쳐 그리기만 한다. 입력의 값은 건드리지 않고, 누르는 것을 막지 않고,
 * 낭독기에도 읽히지 않는다. 두 번 되풀이하고 빈 별로 끝난다. stopped 면 바로 비운다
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
            <span className={styles.finger}>
              <TouchIcon filled />
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
