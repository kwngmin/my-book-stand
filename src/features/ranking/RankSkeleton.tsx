import { Bone, BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { cn } from "@/lib/utils";
import {
  board,
  byline,
  smallCard,
  smallCover,
  smallList,
  smallText,
  smallTitle,
  topCard,
  topList,
  topMedal,
  topPlace,
  topStand,
  topText,
  topTitle,
} from "./rank-layout";

/** 순위를 기다리는 동안. 카드 세 장과 표지 여섯 장 */
export const RankSkeleton = () => (
  <SkeletonGroup className={board}>
    <div className={topList}>
      {[true, false, false].map((first, i) => (
        <div key={i} className={cn("grid rounded-xl", first ? "bg-winner" : "bg-floor")}>
          <Pulse index={i} className={cn(topCard(first), "bg-transparent")}>
            <Bone className={cn(topStand, "rounded-[3px]! rounded-b-none!")} />
            <Bone className={cn(topMedal(first), "rounded-full!")} />
            <div className={topText}>
              <BoneLine width="30px" height={12} className={cn("text-xs leading-5", topPlace)} />
              <BoneLine width="70%" height={14} className={topTitle(first)} />
              <BoneLine width="45%" height={10} className={byline} />
              <BoneLine width="55%" height={12} className={byline} />
            </div>
          </Pulse>
        </div>
      ))}
    </div>
    <div className={smallList}>
      {[3, 4, 5, 6, 7, 8].map((i) => (
        <Pulse key={i} index={i} className={smallCard}>
          <Bone className={cn(smallCover, "rounded-[4px]!")} />
          <div className={smallText}>
            <BoneLine width="80%" height={14} className={smallTitle} />
            <BoneLine width="55%" height={10} className="text-xs" />
            <BoneLine width="64px" height={12} className={byline} />
          </div>
        </Pulse>
      ))}
    </div>
  </SkeletonGroup>
);
