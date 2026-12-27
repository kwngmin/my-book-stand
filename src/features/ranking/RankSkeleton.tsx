import { Bone, BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { cn } from "@/lib/utils";
import {
  board,
  byline,
  smallCard,
  smallCover,
  smallList,
  topCard,
  topCover,
  topList,
  topText,
  topTitle,
} from "./rank-layout";

/** 순위를 기다리는 동안. 카드 세 장과 작은 카드 여섯 장 */
export const RankSkeleton = () => (
  <SkeletonGroup className={board}>
    <div className={topList}>
      {[true, false, false].map((first, i) => (
        <div key={i} className={cn("grid rounded-xl", first ? "bg-[#352c1d]" : "bg-floor")}>
          <Pulse index={i} className={cn(topCard(first), "bg-transparent")}>
            <Bone className={`aspect-[2/3] shrink-0 rounded-[3px]! ${topCover(first)}`} />
            <div className={topText}>
              <div className={topTitle(first)}>
                <BoneLine width="70%" height={14} />
              </div>
              <BoneLine width="45%" height={10} className={byline} />
              <BoneLine width="55%" height={12} className={byline} />
              <Bone className="mt-1 size-10 rounded-full!" />
            </div>
          </Pulse>
        </div>
      ))}
    </div>
    <div className={smallList}>
      {[3, 4, 5, 6, 7, 8].map((i) => (
        <div key={i} className="border-t">
          <Pulse index={i} className={cn(smallCard, "border-0")}>
            <div className="flex gap-3">
              <Bone className={`aspect-[2/3] shrink-0 rounded-[3px]! ${smallCover}`} />
              <div className="min-w-0 flex-1">
                <BoneLine width="30px" height={12} className="text-xs leading-5" />
                <BoneLine width="80%" height={14} className="text-sm leading-6" />
                <BoneLine width="55%" height={10} className="text-xs" />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <BoneLine width="64px" height={12} className={byline} />
              <Bone className="size-10 rounded-full!" />
            </div>
          </Pulse>
        </div>
      ))}
    </div>
  </SkeletonGroup>
);
