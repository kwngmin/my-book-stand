"use client";

import { useRef, useState } from "react";
import { AddIcon } from "@/components/icons";
import { TitledScreen } from "@/components/TitledScreen";
import { Toast } from "@/components/Toast";
import { barButton } from "@/features/bookshelf/bar-button";
import { useToast } from "@/features/bookshelf/use-toast";
import { useT } from "@/i18n/client";
import { AddFriendDialog } from "./AddFriendDialog";
import { ExploreTitle } from "./ExploreTitle";
import { Friends, type FriendRow } from "./Friends";

/** 둘러보기. 로그인한 사람이 저장한 이웃의 책장을 보고, 제목 줄의 버튼으로 더한다 */
export function Explore({ friends }: { friends: FriendRow[] }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { toast, notify } = useToast();
  const open = () => setAdding(true);

  return (
    <>
      <TitledScreen
        title={<ExploreTitle />}
        action={
          <button
            ref={buttonRef}
            type="button"
            data-add-friend
            aria-label={t("friends.addTitle")}
            aria-haspopup="dialog"
            title={t("friends.addTitle")}
            onClick={open}
            className={barButton}
          >
            <AddIcon />
          </button>
        }
      >
        <Friends friends={friends} onAdd={open} />
      </TitledScreen>
      <AddFriendDialog
        open={adding}
        onClose={() => setAdding(false)}
        onAdded={() => notify(t("friends.added"))}
        // 빈 목록에서 누른 버튼은 추가하고 나면 사라진다
        finalFocus={buttonRef}
      />
      <Toast text={toast} className="fixed! bottom-[calc(var(--dock)+16px)] z-20" />
    </>
  );
}
