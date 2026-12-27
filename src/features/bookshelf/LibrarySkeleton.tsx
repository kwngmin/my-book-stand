"use client";

import { useEffect, useState } from "react";
import { Bone, BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";

/** 지금 보이는 스켈레톤이 처음 선 때 */
let since: number | null = null;

/** 서재의 줄(Library.tsx)과 높이가 같다. 책장을 여는 화면이 먼저 보여 주고 있었으면 이어받는다 */
export function LibrarySkeleton({ rows = 12 }: { rows?: number }) {
  const [now] = useState(() => since !== null && performance.now() - since > 200);
  useEffect(() => {
    const mine = (since ??= performance.now());
    // 이어받는 스켈레톤이 그려진 다음에 잊는다
    return () => void setTimeout(() => since === mine && (since = null));
  }, []);
  return (
    <SkeletonGroup now={now} className="md:grid md:grid-cols-2 md:gap-x-8">
      {Array.from({ length: Math.min(rows, 12) }, (_, i) => (
        <div key={i} className="border-b">
          <Pulse index={i} className="flex items-center gap-3 py-2">
            <Bone className="h-[66px] w-11 shrink-0 rounded-[3px]!" />
            <div className="min-w-0 flex-1">
              <BoneLine width="60%" height={14} className="text-base" />
              <BoneLine width="35%" height={12} className="text-sm" />
              <BoneLine width="20%" height={10} className="text-[13px] leading-[18px]" />
            </div>
          </Pulse>
        </div>
      ))}
    </SkeletonGroup>
  );
}
