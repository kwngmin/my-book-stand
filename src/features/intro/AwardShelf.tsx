"use client";

import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { WINNERS } from "./sample-books";
import { SampleBook } from "./SampleFaces";
import { Scene } from "./Scene";
import styles from "./scenes.module.css";

/** 어워드 — 순위를 적은 띠지를 두른 세 권 */
export function AwardShelf({ year }: { year: number }) {
  const t = useT();
  /** 숫자만 크게 쓴다 */
  const [before, after] = t("awards.place", { rank: "\n" }).split("\n");
  return (
    <Scene title="nav.awards" body="intro.awardsBody" className={styles.awards}>
      <div className={styles.podium} aria-hidden>
        {WINNERS.map((sample, i) => (
          <div key={sample.title} className={styles.winner}>
            <SampleBook sample={sample} at={`award${i}`} />
            <div className={styles.belt}>
              <p className={cn(styles.rank, titleFont("0"))}>
                {before && <span>{before}</span>}
                {i + 1}
                {after && <span>{after}</span>}
              </p>
              {i === 0 && <p className={styles.belongs}>{t("awards.summary", { year })}</p>}
            </div>
          </div>
        ))}
      </div>
    </Scene>
  );
}
