"use client";

import { useCallback, useState, useTransition, type FormEvent } from "react";
import { ProgressIcon } from "@/components/icons";
import { followVisibleArea, phoneTop } from "@/components/phone-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/i18n/client";
import { countLetters, tidyLine } from "@/lib/text";
import { cn } from "@/lib/utils";
import { saveFriendMemo } from "./actions";
import type { FriendRow } from "./Friends";
import { FRIEND_MEMO_MAX } from "./limits";

/** 이웃에게 붙이는 메모 쓰기 */
export function FriendMemoDialog({ friend, onClose }: { friend: FriendRow | null; onClose: () => void }) {
  const t = useT();
  // 창이 닫히는 동안에도 글을 그대로 둔다
  const [shown, setShown] = useState(friend);
  const [memo, setMemo] = useState("");
  const [message, setMessage] = useState("");
  const [saving, start] = useTransition();
  if (friend && friend !== shown) {
    setShown(friend);
    setMemo(friend.memo ?? "");
    setMessage("");
  }
  // 창이 생기는 순간 초점을 준다. iOS 는 누른 것을 처리하는 동안 초점을 받아야 자판을 올린다
  const focusNow = useCallback((field: HTMLInputElement | null) => {
    field?.focus({ preventScroll: true });
    field?.select();
  }, []);

  const left = FRIEND_MEMO_MAX - countLetters(tidyLine(memo));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!shown || saving || left < 0) return;
    setMessage("");
    start(async () => {
      const answer = await saveFriendMemo({ friend: shown.publicId, memo }).catch(() => null);
      // 새 목록이 화면에 온 뒤에 닫는다
      start(() => {
        if (answer?.ok) onClose();
        else setMessage(answer?.message ?? t("error.offline"));
      });
    });
  };

  return (
    <Dialog
      open={friend !== null}
      onOpenChange={(open) => {
        if (open || saving) return;
        setShown(null); // 같은 이웃을 다시 열면 저장된 메모부터 보인다
        onClose();
      }}
      onOpenChangeComplete={(open) => !open && setShown(null)}
    >
      <DialogContent ref={followVisibleArea} className={cn("gap-4 p-5", phoneTop)}>
        <DialogHeader className="pr-8">
          <DialogTitle className="leading-snug wrap-anywhere">
            {t("friends.memoFor", { name: shown?.nickname ?? t("profile.anonymous") })}
          </DialogTitle>
          <DialogDescription>{t("friends.memoHelp")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-3">
          <input
            ref={focusNow}
            aria-label={t("friends.memoLabel")}
            aria-describedby="friend-memo-left friend-memo-message"
            aria-invalid={left < 0 || message !== ""}
            value={memo}
            onChange={(event) => {
              setMemo(event.target.value);
              setMessage("");
            }}
            readOnly={saving}
            autoComplete="off"
            enterKeyHint="done"
            className="h-12 w-full min-w-0 rounded-lg bg-field px-3 text-base outline-hidden focus:bg-field-focus"
          />
          <p id="friend-memo-message" role="alert" className="text-destructive empty:hidden">
            {message}
          </p>
          <div className="flex items-center justify-end gap-3">
            <p
              id="friend-memo-left"
              className={cn("text-xs text-muted-foreground tabular-nums", left < 0 && "text-destructive")}
            >
              {left < 0 ? t("writing.over", { count: -left }) : t("writing.left", { count: left })}
            </p>
            <Button type="submit" className="h-12 px-5" disabled={saving || left < 0}>
              {saving && <ProgressIcon onLight className="animate-spin" />}
              {t("memo.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
