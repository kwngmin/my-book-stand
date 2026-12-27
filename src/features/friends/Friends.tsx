"use client";

import Link from "next/link";
import { useId, useRef, useState } from "react";
import { AddIcon, DeleteIcon, EditIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/client";
import { FriendMemoDialog } from "./FriendMemoDialog";
import { FriendName } from "./FriendName";
import { RemoveFriendDialog } from "./RemoveFriendDialog";

/** 목록의 한 줄 */
export interface FriendRow {
  publicId: string;
  /** 닉네임이 없으면 null */
  nickname: string | null;
  memo: string | null;
}

export const friendsHeading = "pt-2 pb-1 text-sm font-semibold text-muted-foreground";

/** 내가 저장한 이웃의 책장. 목록은 늘 서버가 준 것을 그린다 */
export function Friends({ friends, onAdd }: { friends: FriendRow[]; onAdd: () => void }) {
  const t = useT();
  const [editing, setEditing] = useState<FriendRow | null>(null);
  const [removing, setRemoving] = useState<FriendRow | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const headingId = useId();

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className={friendsHeading}>
        {t("friends.shelves")}
      </h2>
      <div ref={listRef} tabIndex={-1} className="outline-none">
        {friends.length === 0 ? (
          <div className="grid gap-1.5 py-16 text-center text-balance [&:lang(ko)]:break-keep">
            <p className="font-medium">{t("friends.empty")}</p>
            <p className="text-sm text-muted-foreground">{t("friends.emptyHelp")}</p>
            <Button className="mt-4 h-12 justify-self-center px-5" onClick={onAdd}>
              <AddIcon onLight />
              {t("friends.addTitle")}
            </Button>
          </div>
        ) : (
          <ul aria-labelledby={headingId} className="animate-in duration-200 fade-in-0">
            {friends.map((friend) => {
              const name = friend.memo ?? friend.nickname ?? t("profile.anonymous");
              return (
                <li key={friend.publicId} className="flex items-center border-b">
                  <Link
                    href={`/s/${friend.publicId}`}
                    data-friend-row
                    className="flex min-h-16 min-w-0 flex-1 items-center rounded-md py-2 pr-2 text-[15px] -outline-offset-2 hover:bg-accent/50"
                  >
                    <FriendName nickname={friend.nickname} memo={friend.memo} />
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("friends.editMemo", { name })}
                    title={t("friends.memoLabel")}
                    className="text-muted-foreground"
                    onClick={() => setEditing(friend)}
                  >
                    <EditIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t("friends.remove", { name })}
                    title={t("friends.removeConfirm")}
                    className="-mr-3 text-muted-foreground"
                    onClick={() => setRemoving(friend)}
                  >
                    <DeleteIcon />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <FriendMemoDialog friend={editing} onClose={() => setEditing(null)} />
      <RemoveFriendDialog friend={removing} onClose={() => setRemoving(null)} listRef={listRef} />
    </section>
  );
}
