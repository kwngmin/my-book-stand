"use client";

import { useEffect, useState } from "react";
import { Bone, BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { cn } from "@/lib/utils";
import styles from "./bookshelf.module.css";

/** 지금 보이는 스켈레톤이 처음 선 때 */
let since: number | null = null;

/** 가장 넓은 화면도 채운다. 휴대폰의 한 줄로도 화면을 넘는다 */
const SHOWN = 24;

/** 서재의 줄(Library.tsx)과 높이가 같다. 책장을 여는 화면이 먼저 보여 주고 있었으면 이어받는다 */
export function LibrarySkeleton({ rows = SHOWN }: { rows?: number }) {
  const [now] = useState(() => since !== null && performance.now() - since > 200);
  useEffect(() => {
    const mine = (since ??= performance.now());
    // 이어받는 스켈레톤이 그려진 다음에 잊는다
    return () => void setTimeout(() => since === mine && (since = null));
  }, []);
  return (
    <SkeletonGroup now={now} className={cn("takes-spare", styles.library)}>
      {Array.from({ length: Math.min(rows, SHOWN) }, (_, i) => (
        <div key={i} className={styles.libraryItem}>
          <Pulse index={i} className={`${styles.libraryRow} flex items-center gap-3 py-2`}>
            <Bone className={`${styles.libraryCover} aspect-[2/3] shrink-0 rounded-[3px]!`} />
            <div className="min-w-0 flex-1">
              <BoneLine width="60%" height={14} className={cn(styles.libraryTitleSize, "text-base")} />
              <BoneLine width="35%" height={12} className={cn(styles.libraryBylineSize, "text-sm")} />
              <BoneLine
                width="20%"
                height={10}
                className={cn(styles.libraryYearsSize, "text-[13px] leading-[18px]")}
              />
            </div>
          </Pulse>
        </div>
      ))}
    </SkeletonGroup>
  );
}
