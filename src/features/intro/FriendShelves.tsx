"use client";

import { FriendName } from "@/features/friends/FriendName";
import { useT } from "@/i18n/client";
import { TASTES } from "./sample-books";
import { Scene } from "./Scene";
import styles from "./scenes.module.css";
import { SpineRow } from "./SpineRow";

/** 둘러보기 — 벽에 어긋나게 단 이웃들의 선반과, 내가 붙인 메모가 있는 이름표 */
export function FriendShelves() {
  const t = useT();
  const friends = [
    { nickname: t("intro.friend1"), memo: t("intro.friendMemo1") },
    { nickname: t("intro.friend2"), memo: t("intro.friendMemo2") },
    { nickname: null, memo: t("intro.friendMemo3") },
  ];
  return (
    <Scene title="nav.friends" body="intro.friendsBody" className={styles.friends}>
      <div className={styles.wall} aria-hidden>
        {friends.map(({ nickname, memo }, i) => (
          <div key={i} className={styles.ledge}>
            <SpineRow samples={TASTES[i]!} className={styles.standing} />
            <div className={styles.owner}>
              <FriendName nickname={nickname} memo={memo} />
            </div>
          </div>
        ))}
      </div>
    </Scene>
  );
}
