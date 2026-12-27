"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type RefObject,
} from "react";
import { ProgressIcon } from "@/components/icons";
import { followVisibleArea, phoneFullScreen, phoneSurface, usePhone } from "@/components/phone-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useBackToClose } from "@/features/bookshelf/use-back-to-close";
import { useT } from "@/i18n/client";
import { countLetters, tidyLine } from "@/lib/text";
import { cn } from "@/lib/utils";
import { addFriend } from "./actions";
import { FRIEND_MEMO_MAX } from "./limits";

interface AddFriendDialogProps {
  open: boolean;
  onClose: () => void;
  onAdded: () => void;
  /** 닫으면 초점을 받을 곳 */
  finalFocus: RefObject<HTMLElement | null>;
}

const field =
  "h-12 w-full min-w-0 rounded-lg bg-field px-3 text-base outline-hidden placeholder:text-muted-foreground/60 focus:bg-field-focus";

/** 이웃 책장 추가. 휴대폰에서는 화면을 다 쓰고, 넓은 화면에서는 가운데의 창이다 */
export function AddFriendDialog({ open, onClose, onAdded, finalFocus }: AddFriendDialogProps) {
  const t = useT();
  const phone = usePhone();
  const [wasOpen, setWasOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [code, setCode] = useState("");
  const [memo, setMemo] = useState("");
  const [message, setMessage] = useState("");
  const [adding, start] = useTransition();
  const codeRef = useRef<HTMLInputElement>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setMounted(true);
      setCode("");
      setMemo("");
      setMessage("");
    }
  }
  // 창이 생기는 순간 초점을 준다. iOS 는 누른 것을 처리하는 동안 초점을 받아야 자판을 올린다
  const attachCode = useCallback((input: HTMLInputElement | null) => {
    codeRef.current = input;
    input?.focus({ preventScroll: true });
  }, []);

  // 연 채로 다른 화면으로 가면 이 화면은 가려진 채 남는다. 다시 왔을 때 열려 있지 않게 한다
  const leave = useRef(onClose);
  useLayoutEffect(() => {
    leave.current = onClose;
  });
  useLayoutEffect(
    () => () => {
      setMounted(false);
      leave.current();
    },
    [],
  );

  const left = FRIEND_MEMO_MAX - countLetters(tidyLine(memo));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (adding || !code.trim() || left < 0) return;
    setMessage("");
    start(async () => {
      const answer = await addFriend({ code, memo }).catch(() => null);
      // 새 목록이 화면에 온 뒤에 닫는다
      start(() => {
        if (answer?.ok) {
          onClose();
          onAdded();
        } else setMessage(answer?.message ?? t("error.offline"));
      });
    });
  };

  /** 닫기 버튼 · Esc · 바깥 누르기 · 뒤로 가기. 닫기 시작했으면 true */
  const requestClose = () => {
    if (adding) return false;
    onClose();
    return true;
  };
  useBackToClose(open, mounted, () => !open || requestClose());

  return (
    <Dialog
      open={open}
      // 휴대폰에서는 막도 창의 바탕으로 보인다. 자판이 내려가는 사이에 눌러도 닫히지 않게 한다
      disablePointerDismissal={phone}
      onOpenChange={(next) => {
        if (!next && open) requestClose();
      }}
      onOpenChangeComplete={(opened) => !opened && setMounted(false)}
    >
      <DialogContent
        ref={followVisibleArea}
        initialFocus={codeRef}
        finalFocus={finalFocus}
        overlayClassName={phoneSurface}
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto sm:max-w-md", phoneFullScreen)}
      >
        <DialogTitle className="shrink-0 pr-10 pb-2">{t("friends.addTitle")}</DialogTitle>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col gap-4">
          <div className="grid shrink-0 gap-1.5">
            <label htmlFor="friend-code">{t("friends.code")}</label>
            <input
              ref={attachCode}
              id="friend-code"
              name="friend-code"
              value={code}
              onChange={(event) => {
                setCode(event.target.value);
                setMessage("");
              }}
              readOnly={adding}
              placeholder="abcde-23456"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="done"
              aria-required
              aria-invalid={message !== ""}
              aria-describedby="friend-code-message"
              className={field}
            />
            <p id="friend-code-message" role="alert" className="text-destructive empty:hidden">
              {message}
            </p>
          </div>
          <div className="grid shrink-0 gap-1.5">
            <label htmlFor="friend-memo">
              {t("friends.memoLabel")} <span className="text-muted-foreground">{t("inquiry.optional")}</span>
            </label>
            <input
              id="friend-memo"
              name="friend-memo"
              value={memo}
              onChange={(event) => {
                setMemo(event.target.value);
                setMessage("");
              }}
              readOnly={adding}
              autoComplete="off"
              enterKeyHint="done"
              aria-invalid={left < 0}
              aria-describedby="friend-memo-note friend-memo-left"
              className={field}
            />
            <div className="flex justify-between gap-3 text-[13px] text-muted-foreground">
              <p id="friend-memo-note">{t("memo.placeholder")}</p>
              <p
                id="friend-memo-left"
                className={cn("shrink-0 text-xs tabular-nums", left < 0 && "text-destructive")}
              >
                {left < 0 ? t("writing.over", { count: -left }) : t("writing.left", { count: left })}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 justify-end">
            <Button type="submit" className="h-12 px-5" disabled={adding || !code.trim() || left < 0}>
              {adding && <ProgressIcon onLight className="animate-spin" />}
              {t("friends.add")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
