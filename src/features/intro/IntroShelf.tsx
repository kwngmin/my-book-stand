"use client";

import { useRef, type CSSProperties } from "react";
import styles from "@/features/bookshelf/bookshelf.module.css";
import { CoverFlow } from "@/features/bookshelf/CoverFlow";
import { fitStage } from "@/features/bookshelf/shelf-geometry";
import { useElementSize } from "@/features/bookshelf/use-element-size";
import { useT } from "@/i18n/client";
import { SAMPLE_BOOKS } from "./sample-books";

/** 선반의 두께(px) */
const PLANK = 6;
/** 처음부터 양옆에 책이 있도록 가운데 책을 펼쳐 둔다 */
const FIRST = { id: SAMPLE_BOOKS[Math.floor(SAMPLE_BOOKS.length / 2)]!.id, isNew: false };

/** 소개 화면의 책장. 실제 책장과 같은 커버플로우에 예시 책을 꽂았다. 서버에 아무것도 묻지 않는다 */
export function IntroShelf({ year }: { year: number }) {
  const t = useT();
  const stageRef = useRef<HTMLDivElement>(null);
  const measured = useElementSize(stageRef);
  const size = measured && { width: measured.width, height: measured.height - PLANK };
  const stage = size && fitStage(size.width, size.height);
  return (
    <div
      ref={stageRef}
      className={styles.stage}
      data-side={stage?.side ? "" : undefined}
      data-short={stage?.short ? "" : undefined}
      style={{ "--plank": `${PLANK}px`, "--below": `${stage?.below ?? 0}px` } as CSSProperties}
    >
      {size ? (
        <CoverFlow
          shelf={{ year, books: SAMPLE_BOOKS }}
          size={size}
          visible
          focus={FIRST}
          handle={null}
          note={t("intro.sample")}
        />
      ) : (
        <div className={styles.plank} />
      )}
    </div>
  );
}
