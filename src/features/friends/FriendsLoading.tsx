"use client";

import { useState } from "react";
import { myShelf } from "@/components/leave-shelf";
import { Bone, BoneLine, Pulse, SkeletonGroup } from "@/components/Loading";
import { TitledScreen } from "@/components/TitledScreen";
import { useT } from "@/i18n/client";
import { ExploreTitle } from "./ExploreTitle";
import { friendsHeading } from "./Friends";

/** 이웃의 목록을 기다리는 화면. 로그인하지 않은 것을 이미 알면 목록이 없으므로 제목만 둔다 */
export function FriendsLoading() {
  const t = useT();
  const [mine] = useState(myShelf);
  return (
    <TitledScreen title={<ExploreTitle />} busy>
      <p className="sr-only">{t("common.loading")}</p>
      {mine !== null && (
        <>
          <h2 className={friendsHeading}>{t("friends.shelves")}</h2>
          <SkeletonGroup>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="border-b">
                <Pulse index={i} className="flex min-h-16 items-center">
                  <BoneLine width="40%" height={14} className="flex-1 text-[15px]" />
                  <Bone className="mx-3 size-6 rounded-full!" />
                  <Bone className="ml-3 size-6 rounded-full!" />
                </Pulse>
              </div>
            ))}
          </SkeletonGroup>
        </>
      )}
    </TitledScreen>
  );
}
