"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
  type RefObject,
} from "react";
import { CloseIcon } from "@/components/icons";
import { followVisibleArea } from "@/components/phone-dialog";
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
import { Dialog, DialogDescription, DialogPortal, DialogTitle } from "@/components/ui/dialog";
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { saveMemo } from "./actions";
import { MEMO_MAX, memoLength, tidyMemo } from "./memo";
import { MemoOpening, type RestingCover } from "./memo-opening";
import { MemoSeat } from "./memo-seat";
import styles from "./memo.module.css";
import type { ShelfBook } from "./types";
import { useBackToClose } from "./use-back-to-close";

/** 메모를 쓰는 책. 창을 열 때마다 새로 만들고, 그 순간의 연도를 함께 붙든다 */
export interface MemoTarget {
  year: number;
  book: ShelfBook;
}

interface MemoDialogProps {
  /** 없으면 닫혀 있거나 닫히는 중이다 */
  target: MemoTarget | null;
  demo: boolean;
  /** 책장에 놓인 표지와 그 자리 */
  coverOf: (id: string) => RestingCover | null;
  /** 닫으면 초점이 돌아갈 책장 */
  shelfOf: () => HTMLElement | null;
  /** 닫히는 중에 책을 다시 눌렀다 */
  onOpen: (id: string) => void;
  onClose: () => void;
  /** 창이 생기고(뒤집히기 직전) 없어질 때(다 닫힌 뒤) */
  onMounted: (mounted: boolean) => void;
  onSaved: (target: MemoTarget, memo: string | null) => void;
  /** 보이지 않게 한 번 열어 보는 것이다(MemoRehearsal.tsx). 초점과 주소의 기록, 뒤의 화면을 건드리지 않는다 */
  rehearsal?: boolean;
}

interface FlippingCoverProps {
  /** 열리는 쪽인지 닫히는 쪽인지. 도중에 바뀌면 지금 모습에서 되돌아간다 */
  opening: boolean;
  /** 다 뒤집혔는지. 그 전에는 메모를 누를 수 없다(글은 칠 수 있다) */
  ready: boolean;
  coverOf: () => RestingCover | null;
  /** 여닫기 시작하는 순간, 화면에 그려지기 전에 불린다 */
  onTurn: (opening: boolean) => void;
  onDone: (opened: boolean) => void;
  /** 여닫는 움직임. 창이 옮겨 가면 MemoSeat 이 알린다 */
  motionRef: RefObject<MemoOpening | null>;
  children: ReactNode;
}

/** 표지가 뒤집히며 창이 되는 움직임. children 은 그 위에 나타나는 메모 */
function FlippingCover({ opening, ready, coverOf, onTurn, onDone, motionRef, children }: FlippingCoverProps) {
  const shade = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const leaf = useRef<HTMLDivElement>(null);
  const turner = useRef<HTMLDivElement>(null);
  const front = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const latest = useRef({ coverOf, onTurn, onDone });
  useLayoutEffect(() => {
    latest.current = { coverOf, onTurn, onDone };
  });

  useLayoutEffect(() => {
    const parts = {
      root: surface.current!.parentElement!,
      shade: shade.current!,
      surface: surface.current!,
      leaf: leaf.current!,
      turner: turner.current!,
      front: front.current!,
      back: back.current!,
      page: page.current!,
    };
    const made = new MemoOpening(
      parts,
      () => latest.current.coverOf(),
      (opened) => latest.current.onDone(opened),
    );
    motionRef.current = made;
    window.addEventListener("resize", made.refit);
    return () => {
      window.removeEventListener("resize", made.refit);
      made.dispose();
    };
  }, [motionRef]);
  useLayoutEffect(() => {
    latest.current.onTurn(opening);
    motionRef.current?.play(opening ? 1 : 0);
  }, [opening, motionRef]);

  return (
    <>
      <div ref={shade} className={styles.shade} data-shade />
      <div ref={surface} className={styles.surface} />
      <div ref={leaf} className={styles.leaf} data-leaf aria-hidden>
        <div ref={turner} className={styles.turner}>
          <div ref={front} className={styles.front} />
          <div ref={back} className={styles.back} />
        </div>
      </div>
      <div ref={page} className={styles.page} data-turned={ready ? "" : undefined} inert={!opening}>
        {children}
      </div>
    </>
  );
}

/** 펼친 책의 메모. 휴대폰에서는 화면을 다 쓰고, 넓은 화면에서는 가운데의 창이다. 책장 주인만 쓰고 본다 */
export function MemoDialog({
  target,
  demo,
  coverOf,
  shelfOf,
  onOpen,
  onClose,
  onMounted,
  onSaved,
  rehearsal = false,
}: MemoDialogProps) {
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  // 닫히는 동안에도 책 이름과 글을 그대로 둔다
  const [shown, setShown] = useState(target);
  const [mounted, setMounted] = useState(rehearsal);
  const [ready, setReady] = useState(false);
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [asking, setAsking] = useState(false);
  const [saving, start] = useTransition();
  /** 저장 버튼을 잇달아 눌러도 한 번만 보낸다 */
  const busy = useRef(false);
  const popupRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  if (target && target !== shown) {
    setShown(target);
    setText(target.book.memo ?? "");
    setMessage("");
    setAsking(false);
    setMounted(true);
  }
  if (!target && ready) setReady(false);

  const book = shown?.book;
  const title = book ? titleOf(book) : "";

  const motionRef = useRef<MemoOpening | null>(null);
  const seat = useRef<MemoSeat | null>(null);
  const attach = useCallback((popup: HTMLDivElement | null) => {
    popupRef.current = popup;
    if (!popup) return;
    const made = (seat.current = new MemoSeat(popup, () => motionRef.current?.refit()));
    const unfollow = followVisibleArea(popup, made.fit);
    return () => {
      popupRef.current = null;
      seat.current = null;
      made.dispose();
      unfollow?.();
    };
  }, []);
  useLayoutEffect(() => {
    if (ready) seat.current?.turn("open");
  }, [ready]);

  /** 연 뒤로 글쇠를 새로 눌렀는지. 책장에서 누르고 있던 Enter 가 줄바꿈으로 들어가지 않게 한다 */
  const typing = useRef(false);

  /**
   * 책을 누른 순간 입력칸에 초점을 준다. iOS 는 누른 것을 처리하는 동안 초점을 받아야 자판을 올리므로
   * (책 꽂기의 autoFocus 와 같다) 움직임이 끝나기를 기다리지 않는다. 닫기 시작할 때 창으로 옮겨 자판을 내린다
   */
  const moveFocus = (opening: boolean) => {
    if (rehearsal) return;
    typing.current = false;
    (opening ? fieldRef : popupRef).current?.focus({ preventScroll: true });
  };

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

  const tell = useRef(onMounted);
  useLayoutEffect(() => {
    tell.current = onMounted;
  });
  useLayoutEffect(() => {
    if (!mounted) return;
    tell.current(true);
    return () => tell.current(false);
  }, [mounted]);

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
      } else setMessage(result?.message ?? t("error.offline"));
    });
  };

  /** 닫기 버튼 · Esc · 뒤로 가기. 닫기 시작했으면 true */
  const requestClose = () => {
    if (saving) return false;
    if (asking) setAsking(false);
    else if (changed) setAsking(true);
    else {
      onClose();
      return true;
    }
    return false;
  };
  useBackToClose(target !== null && !rehearsal, mounted, () => target === null || requestClose());

  /** 닫히는 중에 책을 다시 누르면 그 자리에서 도로 열린다 */
  const reopen = () => {
    if (!target && shown) onOpen(shown.book.id);
  };

  return (
    <Dialog
      open={mounted}
      modal={!rehearsal}
      // 바깥(막)을 누른 것은 아래에서 가려 듣는다
      disablePointerDismissal
      onOpenChange={(open) => {
        if (!open && target) requestClose();
      }}
    >
      <DialogPortal>
        <DialogPrimitive.Popup
          ref={attach}
          // 초점은 moveFocus 가 옮긴다
          initialFocus={false}
          finalFocus={rehearsal ? false : shelfOf}
          className={cn(
            styles.popup,
            "text-sm text-popover-foreground",
            rehearsal && "pointer-events-none opacity-0! *:pointer-events-none",
          )}
          {...(rehearsal && { role: "presentation", "aria-hidden": true, inert: true, "data-rehearsal": "" })}
          onMouseDown={(event) => {
            // 뒤집히는 동안 화면을 또 눌러도 초점과 자판을 잃지 않는다
            if (target && !ready) event.preventDefault();
          }}
          onClick={(event) => {
            // 두 번 눌러 연 둘째 손가락이 막을 누른 것으로 여겨지지 않게, 다 열린 뒤에만 닫는다
            if (ready && event.target instanceof HTMLElement && "shade" in event.target.dataset)
              requestClose();
            const cover = !target && shown && coverOf(shown.book.id);
            if (!cover) return;
            const [x, y] = [event.clientX - cover.left, event.clientY - cover.top];
            if (x >= 0 && x <= cover.width && y >= 0 && y <= cover.height) reopen();
          }}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget || event.repeat) return;
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault(); // 초점을 받을 입력칸에 글자로 들어가지 않게 한다
            reopen();
          }}
        >
          <FlippingCover
            opening={target !== null}
            ready={ready}
            coverOf={() => (shown ? coverOf(shown.book.id) : null)}
            motionRef={motionRef}
            onTurn={(opening) => {
              seat.current?.turn(opening ? "opening" : "closing");
              moveFocus(opening);
            }}
            onDone={(opened) => (opened ? setReady(true) : setMounted(false))}
          >
            <div
              data-step="1"
              className="grid shrink-0 gap-1 pr-10 [@media(max-height:480px)]:flex [@media(max-height:480px)]:min-h-[32px] [@media(max-height:480px)]:items-baseline [@media(max-height:480px)]:gap-2 [@media(max-height:480px)]:*:first:shrink-0"
            >
              <DialogTitle>{t("memo.title")}</DialogTitle>
              <DialogDescription className="line-clamp-1 text-[13px] wrap-anywhere">
                <a href={book?.link} className={titleFont(title)} target="_blank" rel="noopener noreferrer">
                  <span lang={book && langOf(book)}>{title}</span>
                  <span className="sr-only"> — {t("store.view", { store: t("store.yes24") })}</span>
                </a>
                {book?.author && (
                  <>
                    {" · "}
                    <span lang="ko">{book.author}</span>
                  </>
                )}
              </DialogDescription>
            </div>
            <textarea
              ref={fieldRef}
              data-step="2"
              aria-label={t("memo.for", { title })}
              aria-describedby="memo-left memo-message"
              aria-invalid={left < 0}
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setMessage("");
              }}
              onKeyDown={(event) => {
                if (!event.repeat) typing.current = true;
                else if (!typing.current) event.preventDefault();
              }}
              readOnly={saving}
              placeholder={t("memo.placeholder")}
              className="min-h-14 w-full min-w-0 flex-1 resize-none rounded-lg bg-field px-3 py-2 text-base leading-relaxed outline-hidden placeholder:text-muted-foreground focus:bg-field-focus phone:min-h-[32px]"
            />
            <p
              id="memo-message"
              data-step="3"
              role="alert"
              className="shrink-0 text-destructive empty:hidden"
            >
              {message}
            </p>
            <div data-step="3" className="flex shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-2">
              <SourceNote demo={demo} className="mr-auto" />
              <p
                id="memo-left"
                className={cn("text-xs text-muted-foreground tabular-nums", left < 0 && "text-destructive")}
              >
                {left < 0 ? t("writing.over", { count: -left }) : t("writing.left", { count: left })}
              </p>
              <Button
                className="h-10 px-5 phone:h-auto phone:min-h-[40px]"
                onClick={save}
                busy={saving}
                disabled={left < 0 || !changed}
              >
                {t("memo.save")}
              </Button>
            </div>
            <DialogPrimitive.Close
              data-slot="dialog-close"
              data-step="1"
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  // 전환이 opacity 까지 맡으면 나타나고 사라지는 것과 다툰다
                  className="absolute transition-colors top-[max(0.25rem,env(safe-area-inset-top))] right-[max(0.25rem,env(safe-area-inset-right))] size-12"
                />
              }
            >
              <CloseIcon />
              <span className="sr-only">{t("common.close")}</span>
            </DialogPrimitive.Close>
          </FlippingCover>
        </DialogPrimitive.Popup>
      </DialogPortal>
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("memo.leaveTitle")}</AlertDialogTitle>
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
              {t("memo.leave")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Dialog>
  );
}
