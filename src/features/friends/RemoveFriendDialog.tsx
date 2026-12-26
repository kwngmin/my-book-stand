"use client";

import { useRef, useState, useTransition, type RefObject } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useT } from "@/i18n/client";
import { removeFriend } from "./actions";
import type { FriendRow } from "./Friends";
import { FriendName } from "./FriendName";

/** 목록에서 빼기 전에 한 번 더 묻는다 */
export function RemoveFriendDialog({
  friend,
  onClose,
  listRef,
}: {
  friend: FriendRow | null;
  onClose: () => void;
  /** 빼고 나면 누른 버튼이 사라지므로 목록이 초점을 받는다 */
  listRef: RefObject<HTMLElement | null>;
}) {
  const t = useT();
  const [asked, setAsked] = useState(friend);
  const [message, setMessage] = useState("");
  const [removing, start] = useTransition();
  const removed = useRef(false);
  if (friend && friend !== asked) {
    setAsked(friend);
    setMessage("");
  }
  const confirm = () => {
    if (!asked) return;
    setMessage("");
    start(async () => {
      const answer = await removeFriend(asked.publicId).catch(() => null);
      removed.current = answer?.ok === true;
      start(() => {
        if (answer?.ok) onClose();
        else setMessage(answer?.message ?? t("error.offline"));
      });
    });
  };
  return (
    <AlertDialog open={friend !== null} onOpenChange={(open) => !open && !removing && onClose()}>
      <AlertDialogContent
        finalFocus={() => {
          const list = removed.current ? listRef.current : true;
          removed.current = false;
          return list;
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t("friends.removeTitle")}</AlertDialogTitle>
          <AlertDialogDescription render={<div />} className="grid gap-1.5 [&:lang(ko)]:break-keep">
            {asked && (
              <FriendName
                nickname={asked.nickname}
                memo={asked.memo}
                className="justify-center text-foreground sm:justify-start"
              />
            )}
            <span>{t("friends.removeBody")}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={removing}>{t("common.keep")}</AlertDialogCancel>
          <AlertDialogAction disabled={removing} onClick={confirm}>
            {t("friends.removeConfirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
