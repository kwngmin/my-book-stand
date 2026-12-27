"use client";

import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { YEARLY } from "./sample-books";
import { Scene } from "./Scene";
import styles from "./scenes.module.css";
import { SpineRow } from "./SpineRow";

/** 연도별 책장 — 연도가 책처럼 선반에 섰다. 멀리 있던 지난해들이 올해로 올수록 가까워진다 */
export function YearShelves({ year }: { year: number }) {
  return (
    <Scene title="intro.years" body="intro.yearsBody" className={styles.years}>
      <div className={styles.tiers} aria-hidden>
        {YEARLY.map((samples, i) => (
          <div key={i} className={styles.tier}>
            <span className={cn(styles.year, titleFont("0"))}>{year - (YEARLY.length - 1 - i)}</span>
            <SpineRow samples={samples} className={styles.yearly} />
          </div>
        ))}
      </div>
    </Scene>
  );
}
