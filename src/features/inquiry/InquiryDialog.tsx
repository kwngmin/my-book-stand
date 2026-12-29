"use client";

import Link from "next/link";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type RefObject,
} from "react";
import { CloseIcon } from "@/components/icons";
import {
  followVisibleArea,
  phoneFullScreen,
  phoneStill,
  phoneSurface,
  usePhone,
  wideTop,
} from "@/components/phone-dialog";
import { playSteps } from "@/components/steps";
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
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { memoLength, tidyMemo } from "@/features/bookshelf/memo";
import { useBackToClose } from "@/features/bookshelf/use-back-to-close";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { sendInquiry } from "./actions";
import { INQUIRY_MAX } from "./limits";

interface InquiryDialogProps {
  open: boolean;
  onClose: () => void;
  /** 닫으면 초점을 받을 곳 */
  finalFocus: RefObject<HTMLElement | null>;
  onSent: () => void;
}

/** 메모 입력칸과 같은 생김새. 선 없이 배경으로 구분하고, 초점이 있으면 밝아진다 */
const field =
  "w-full min-w-0 rounded-lg bg-field px-3 text-base outline-hidden placeholder:text-muted-foreground focus:bg-field-focus";

/** 문의하기. 휴대폰에서는 화면을 다 쓰고, 넓은 화면에서는 위쪽 가운데의 창이다. 로그인하지 않아도 보낼 수 있다 */
export function InquiryDialog({ open, onClose, finalFocus, onSent }: InquiryDialogProps) {
  const t = useT();
  const phone = usePhone();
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
  const popupRef = useRef<HTMLDivElement>(null);
  /** 나타나던 것을 멈춘다 */
  const stopSteps = useRef(() => {});
  /** 창은 여는 것보다 한 박자 늦게 생기므로 생기는 순간부터 나타낸다 */
  const attach = useCallback((popup: HTMLDivElement | null) => {
    popupRef.current = popup;
    if (!popup) return;
    const unfollow = followVisibleArea(popup);
    stopSteps.current = playSteps(popup, true);
    return () => {
      popupRef.current = null;
      stopSteps.current();
      unfollow?.();
    };
  }, []);
  // 닫거나, 다 닫히기 전에 도로 열었다
  useLayoutEffect(() => {
    if (!popupRef.current) return;
    stopSteps.current();
    stopSteps.current = playSteps(popupRef.current, open);
  }, [open]);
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
      } else setMessage(result?.message ?? t("inquiry.offline"));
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
      // 휴대폰에서는 막도 창의 바탕으로 보인다. 자판이 내려가는 사이에 눌러도 닫히지 않게 한다
      disablePointerDismissal={phone}
      onOpenChange={(next) => {
        if (!next && open) requestClose();
      }}
      onOpenChangeComplete={(opened) => !opened && setMounted(false)}
    >
      <DialogContent
        ref={attach}
        showCloseButton={false}
        onMouseDown={(event) => {
          // 아직 나타나지 않은 곳을 눌러도 초점과 자판을 잃지 않는다
          if ("arriving" in event.currentTarget.dataset) event.preventDefault();
        }}
        initialFocus={contentRef}
        finalFocus={finalFocus}
        overlayClassName={cn(phoneSurface, phoneStill.overlay)}
        className={cn(
          "flex flex-col overflow-y-auto sm:max-w-md wide:scroll-pb-20",
          phoneFullScreen,
          phoneStill.scroller,
          wideTop,
        )}
      >
        <DialogTitle data-step="1" className="shrink-0 pr-10 pb-2 opacity-0">
          {t("profile.inquiry")}
        </DialogTitle>
        <form onSubmit={send} noValidate className="flex min-h-0 flex-1 flex-col gap-3">
          <textarea
            ref={attachContent}
            data-step="2"
            aria-label={t("inquiry.content")}
            aria-describedby="inquiry-left inquiry-message"
            aria-invalid={left < 0}
            aria-required
            value={content}
            onChange={(event) => {
              setContent(event.target.value);
              setMessage("");
            }}
            readOnly={sending}
            placeholder={t("inquiry.placeholder")}
            className={cn(
              field,
              "h-48 min-h-[64px] opacity-0 resize-none py-2 leading-relaxed phone:h-auto phone:flex-1",
            )}
          />
          <div
            data-step="3"
            className="flex shrink-0 flex-col gap-3 opacity-0 in-data-arriving:pointer-events-none"
          >
            <div className="grid shrink-0 gap-1.5">
              <label htmlFor="inquiry-email">
                {t("inquiry.email")} <span className="text-muted-foreground">{t("inquiry.optional")}</span>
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
                aria-invalid={message === t("inquiry.badEmail")}
                aria-describedby="inquiry-email-note inquiry-message"
                className={cn(field, "h-11")}
              />
              <p id="inquiry-email-note" className="text-[13px] text-muted-foreground">
                {t("inquiry.emailWhy")}
              </p>
            </div>
            <p className="shrink-0 text-[13px] text-muted-foreground [&:lang(ko)]:break-keep">
              {t.rich("inquiry.privacy", {
                // 쓰던 글이 사라지지 않게 새 창으로 연다
                policy: (
                  <Link
                    href="/privacy"
                    prefetch={false}
                    target="_blank"
                    className="font-medium whitespace-nowrap text-foreground underline underline-offset-4"
                  >
                    {t("privacy.title")}
                  </Link>
                ),
              })}
            </p>
            {/* 사람에게는 보이지도 읽히지도 않는 칸. 자동으로 채워 보내는 것을 거른다 */}
            <div aria-hidden className="absolute size-0 overflow-hidden">
              <input ref={trapRef} type="text" name="inquiry-extra" tabIndex={-1} autoComplete="off" />
            </div>
            {/* 태블릿의 자판이 창을 줄이면 알림과 이 줄은 창의 아래에 붙어 있고 나머지가 그 뒤로 구른다 */}
            <div className="flex shrink-0 flex-col gap-3 wide:sticky wide:-bottom-4 wide:-mx-4 wide:-mt-3 wide:-mb-4 wide:bg-popover wide:px-4 wide:pt-3 wide:pb-4">
              <p id="inquiry-message" role="alert" className="shrink-0 text-destructive empty:hidden">
                {message}
              </p>
              <div className="flex shrink-0 items-center justify-end gap-3">
                <p
                  id="inquiry-left"
                  className={cn("text-xs text-muted-foreground tabular-nums", left < 0 && "text-destructive")}
                >
                  {left < 0 ? t("writing.over", { count: -left }) : t("writing.left", { count: left })}
                </p>
                <Button
                  type="submit"
                  className="h-12 px-5"
                  busy={sending}
                  disabled={length === 0 || left < 0}
                >
                  {t("inquiry.send")}
                </Button>
              </div>
            </div>
          </div>
        </form>
        <DialogClose
          data-step="1"
          render={<Button variant="ghost" className="absolute top-1 right-1 opacity-0" size="icon" />}
        >
          <CloseIcon />
          <span className="sr-only">{t("common.close")}</span>
        </DialogClose>
      </DialogContent>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("inquiry.leaveTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("writing.lost")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("writing.continue")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setAsking(false);
                onClose();
              }}
            >
              {t("inquiry.leave")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
