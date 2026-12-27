"use client";

import { useRef, useState } from "react";
import { AddIcon } from "@/components/icons";
import { BarPart } from "@/components/ScreenBar";
import { TitledScreen } from "@/components/TitledScreen";
import { Toast } from "@/components/Toast";
import { Button } from "@/components/ui/button";
import { useToast } from "@/features/bookshelf/use-toast";
import { useT } from "@/i18n/client";
import { AddFriendDialog } from "./AddFriendDialog";
import { Friends, type FriendRow } from "./Friends";

/** 둘러보기. 로그인한 사람이 저장한 이웃의 책장을 보고, 앱바의 버튼으로 더한다 */
export function Explore({ friends }: { friends: FriendRow[] }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const { toast, notify } = useToast();
  const open = () => setAdding(true);

  return (
    <>
      <BarPart name="action">
        <Button
          ref={buttonRef}
          variant="ghost"
          size="icon"
          aria-label={t("friends.addTitle")}
          aria-haspopup="dialog"
          title={t("friends.addTitle")}
          // 보이는 크기는 언어 버튼과 같은 40px, 누르는 자리는 48px
          className="touch-target mx-1 size-10 text-muted-foreground"
          onClick={open}
        >
          <AddIcon />
        </Button>
      </BarPart>
      <TitledScreen title={t("nav.friends")}>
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
