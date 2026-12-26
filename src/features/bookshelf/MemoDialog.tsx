"use client";

import { useCallback, useRef, useState, useTransition } from "react";
import { ProgressIcon } from "@/components/icons";
import { followVisibleArea, phoneFullScreen } from "@/components/phone-dialog";
import { SourceNote } from "@/components/SourceNote";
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
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { saveMemo } from "./actions";
import { MEMO_MAX, memoLength, tidyMemo } from "./memo";
import type { ShelfBook } from "./types";

/** 메모를 쓰는 책. 창을 열 때마다 새로 만들고, 그 순간의 연도를 함께 붙든다 */
export interface MemoTarget {
  year: number;
  book: ShelfBook;
}

interface MemoDialogProps {
  /** 없으면 닫혀 있다 */
  target: MemoTarget | null;
  demo: boolean;
  onClose: () => void;
  onSaved: (target: MemoTarget, memo: string | null) => void;
}

/** 책을 두 번 누른 둘째 손가락이 창 바깥을 누른 것으로 여겨지지 않게 기다리는 시간(ms) */
const DOUBLE_TAP_MS = 500;

/** 펼친 책의 메모. 휴대폰에서는 화면을 다 쓰고, 자판이 올라오면 남은 자리에 맞춘다. 책장 주인만 쓰고 본다 */
export function MemoDialog({ target, demo, onClose, onSaved }: MemoDialogProps) {
  // 닫히는 동안에도 책 이름과 글을 그대로 둔다
  const [shown, setShown] = useState(target);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState(false);
  const [saving, start] = useTransition();
  const openedAt = useRef(0);
  /** 저장 버튼을 잇달아 눌러도 한 번만 보낸다 */
  const busy = useRef(false);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  if (target && target !== shown) {
    setShown(target);
    setText(target.book.memo ?? "");
    setMessage("");
    setAsking(false);
  }

  const book = shown?.book;

  const attach = useCallback((popup: HTMLDivElement | null) => {
    openedAt.current = performance.now();
    return followVisibleArea(popup);
  }, []);

  const left = MEMO_MAX - memoLength(tidyMemo(text));
  const changed = tidyMemo(text) !== (book?.memo ?? "");

  const save = () => {
    if (!shown || busy.current) return;
    busy.current = true;
    setMessage("");
    start(async () => {
      const result = await saveMemo({ entryId: shown.book.id, memo: text }).catch(() => null);
      busy.current = false;
      if (result?.ok) {
        onSaved(shown, result.memo);
        onClose();
      } else setMessage(result?.message ?? "연결이 끊겼습니다. 다시 시도해 주세요");
    });
  };

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open, { reason, event }) => {
        if (open || saving) return;
        if (reason === "outside-press" && event.timeStamp - openedAt.current < DOUBLE_TAP_MS) return;
        if (changed) setAsking(true);
        else onClose();
      }}
    >
      <DialogContent
        ref={attach}
        initialFocus={fieldRef}
        className={cn(
          "flex max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-y-auto sm:max-w-lg",
          phoneFullScreen,
          // 가로로 든 휴대폰. 자판까지 올라오면 자리가 얼마 없다
          "[@media(max-height:480px)]:gap-2 [@media(max-height:480px)]:pt-[max(0.5rem,env(safe-area-inset-top))]",
          "[@media(max-height:480px)]:pb-[max(0.5rem,var(--view-bottom,env(safe-area-inset-bottom)))]",
          "[@media(max-height:480px)]:*:data-[slot=dialog-close]:top-[env(safe-area-inset-top,0px)] [@media(max-height:480px)]:*:data-[slot=dialog-close]:size-[40px]",
          // 보이는 것은 40px, 누르는 자리는 아래와 양옆으로 48px
          "[@media(max-height:480px)]:*:data-[slot=dialog-close]:after:absolute [@media(max-height:480px)]:*:data-[slot=dialog-close]:after:-inset-x-[5px]",
          "[@media(max-height:480px)]:*:data-[slot=dialog-close]:after:-top-px [@media(max-height:480px)]:*:data-[slot=dialog-close]:after:-bottom-[9px]",
        )}
      >
        <div className="grid shrink-0 gap-1 pr-10 [@media(max-height:480px)]:flex [@media(max-height:480px)]:min-h-[32px] [@media(max-height:480px)]:items-baseline [@media(max-height:480px)]:gap-2 [@media(max-height:480px)]:*:first:shrink-0">
          <DialogTitle>메모</DialogTitle>
          <DialogDescription className="line-clamp-1 text-[13px] wrap-anywhere">
            <a
              href={book?.link}
              className={titleFont(book?.title ?? "")}
              target="_blank"
              rel="noopener noreferrer"
            >
              {book?.title}
              <span className="sr-only"> — 예스24에서 보기(새 창)</span>
            </a>
            {book?.author && ` · ${book.author}`}
          </DialogDescription>
        </div>
        <textarea
          ref={fieldRef}
          aria-label={`${book?.title} 메모`}
          aria-describedby="memo-left memo-message"
          aria-invalid={left < 0}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setMessage("");
          }}
          readOnly={saving}
          placeholder="나만 볼 수 있는 메모입니다"
          className="h-56 min-h-14 w-full min-w-0 shrink resize-none rounded-lg border border-input bg-background px-3 py-2 text-base leading-relaxed -outline-offset-1 aria-invalid:border-destructive phone:h-auto phone:min-h-[32px] phone:flex-1"
        />
        <p id="memo-message" role="alert" className="shrink-0 text-destructive empty:hidden">
          {message}
        </p>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-2">
          <SourceNote demo={demo} className="mr-auto" />
          <p
            id="memo-left"
            className={cn("text-xs text-muted-foreground tabular-nums", left < 0 && "text-destructive")}
          >
            {left < 0 ? `${-left}자 넘었습니다` : `${left}자 남음`}
          </p>
          <Button
            className="h-10 px-5 phone:h-auto phone:min-h-[40px]"
            onClick={save}
            disabled={saving || left < 0 || !changed}
          >
            {saving && <ProgressIcon onLight className="animate-spin" />}
            저장
          </Button>
        </div>
      </DialogContent>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>저장하지 않고 닫을까요?</AlertDialogTitle>
            <AlertDialogDescription>방금 쓴 글이 사라집니다</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>계속 쓰기</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setAsking(false);
                onClose();
              }}
            >
              저장하지 않고 닫기
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
