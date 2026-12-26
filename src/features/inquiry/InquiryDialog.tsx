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
import { followVisibleArea, phoneFullScreen } from "@/components/phone-dialog";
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
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { memoLength, tidyMemo } from "@/features/bookshelf/memo";
import { useBackToClose } from "@/features/bookshelf/use-back-to-close";
import { cn } from "@/lib/utils";
import { sendInquiry } from "./actions";
import { EMAIL_INVALID, INQUIRY_MAX } from "./limits";

interface InquiryDialogProps {
  open: boolean;
  onClose: () => void;
  /** 닫으면 초점을 받을 곳 */
  finalFocus: RefObject<HTMLElement | null>;
  onSent: () => void;
}

/** Material 3 의 filled text field. 아래 표시선이 평소 1px, 초점이 있으면 2px 이고 틀리면 붉다 */
const field = [
  "w-full min-w-0 rounded-t-lg border-b border-(--indicator) bg-field px-3 text-base outline-hidden placeholder:text-muted-foreground",
  "[--indicator:var(--muted-foreground)] focus:bg-field-focus focus:shadow-[inset_0_-1px_0_var(--indicator)] focus:[--indicator:var(--foreground)] aria-invalid:[--indicator:var(--destructive)]",
];

/** 문의하기. 휴대폰에서는 화면을 다 쓰고, 넓은 화면에서는 가운데의 창이다. 로그인하지 않아도 보낼 수 있다 */
export function InquiryDialog({ open, onClose, finalFocus, onSent }: InquiryDialogProps) {
  const [wasOpen, setWasOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [content, setContent] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState(false);
  const [sending, start] = useTransition();
  /** 보내기를 잇달아 눌러도 한 번만 보낸다 */
  const busy = useRef(false);
  /** 마지막으로 보내 본 글과 그 id. 저장됐는데 답을 받지 못한 글을 그대로 다시 보내도 겹쳐 저장되지 않는다 */
  const tried = useRef({ id: "", what: "" });
  const contentRef = useRef<HTMLTextAreaElement>(null);
  /**
   * 창이 생기는 순간 내용 칸에 초점을 준다. iOS 는 누른 것을 처리하는 동안 초점을 받아야 자판을 올리므로
   * (책 꽂기 · 메모와 같다) 창이 다 나타나기를 기다리지 않는다
   */
  const attachContent = useCallback((field: HTMLTextAreaElement | null) => {
    contentRef.current = field;
    field?.focus({ preventScroll: true });
  }, []);
  const trapRef = useRef<HTMLInputElement>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setMounted(true);
      setContent("");
      setEmail("");
      setMessage("");
      setAsking(false);
    }
  }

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

  const length = memoLength(tidyMemo(content));
  const left = INQUIRY_MAX - length;

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (busy.current || length === 0 || left < 0) return;
    busy.current = true;
    setMessage("");
    const what = JSON.stringify([content, email]);
    if (tried.current.what !== what) tried.current = { id: crypto.randomUUID(), what };
    const { id } = tried.current;
    const trap = trapRef.current?.value ?? "";
    start(async () => {
      const result = await sendInquiry({ id, content, email, trap }).catch(() => null);
      busy.current = false;
      if (result?.ok) {
        tried.current = { id: "", what: "" };
        onClose();
        onSent();
      } else setMessage(result?.message ?? "연결이 끊겼습니다. 다시 보내 주세요");
    });
  };

  /** 닫기 버튼 · Esc · 바깥 누르기 · 뒤로 가기. 닫기 시작했으면 true */
  const requestClose = () => {
    if (sending) return false;
    if (asking) setAsking(false);
    else if (content.trim() || email.trim()) setAsking(true);
    else {
      onClose();
      return true;
    }
    return false;
  };
  useBackToClose(open, mounted, () => !open || requestClose());

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && open) requestClose();
      }}
      onOpenChangeComplete={(opened) => !opened && setMounted(false)}
    >
      <DialogContent
        ref={followVisibleArea}
        initialFocus={contentRef}
        finalFocus={finalFocus}
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col overflow-y-auto sm:max-w-md", phoneFullScreen)}
      >
        <DialogTitle className="shrink-0 pr-10 pb-2">문의하기</DialogTitle>
        <form onSubmit={send} noValidate className="flex min-h-0 flex-1 flex-col gap-3">
          <textarea
            ref={attachContent}
            aria-label="내용"
            aria-describedby="inquiry-left inquiry-message"
            aria-invalid={left < 0}
            aria-required
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
              setMessage("");
            }}
            readOnly={sending}
            placeholder="내용을 적어 주세요"
            className={cn(
              field,
              "h-48 resize-none py-2 leading-relaxed phone:h-auto phone:min-h-[64px] phone:flex-1",
            )}
          />
          <div className="grid shrink-0 gap-1.5">
            <label htmlFor="inquiry-email">
              이메일 <span className="text-muted-foreground">(선택)</span>
            </label>
            <input
              id="inquiry-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                setMessage("");
              }}
              readOnly={sending}
              aria-invalid={message === EMAIL_INVALID}
              aria-describedby="inquiry-email-note inquiry-message"
              className={cn(field, "h-11")}
            />
            <p id="inquiry-email-note" className="text-[13px] text-muted-foreground">
              답장을 받으려면 적어 주세요. 답장에만 씁니다.
            </p>
          </div>
          {/* 사람에게는 보이지도 읽히지도 않는 칸. 자동으로 채워 보내는 것을 거른다 */}
          <div aria-hidden className="absolute size-0 overflow-hidden">
            <input ref={trapRef} type="text" name="inquiry-extra" tabIndex={-1} autoComplete="off" />
          </div>
          <p id="inquiry-message" role="alert" className="shrink-0 text-destructive empty:hidden">
            {message}
          </p>
          <div className="flex shrink-0 items-center justify-end gap-3">
            <p
              id="inquiry-left"
              className={cn("text-xs text-muted-foreground tabular-nums", left < 0 && "text-destructive")}
            >
              {left < 0 ? `${-left}자 넘었습니다` : `${left}자 남음`}
            </p>
            <Button type="submit" className="h-12 px-5" disabled={sending || length === 0 || left < 0}>
              {sending && <ProgressIcon onLight className="animate-spin" />}
              보내기
            </Button>
          </div>
        </form>
      </DialogContent>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>보내지 않고 닫을까요?</AlertDialogTitle>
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
              보내지 않고 닫기
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
