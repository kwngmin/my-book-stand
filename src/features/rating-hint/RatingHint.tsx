"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type Ref,
} from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { BookTitle } from "@/features/books/PendingBook";
import { useBookTitle } from "@/features/books/use-book-title";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { keptLibrary, watchLibrary } from "@/features/bookshelf/library-memory";
import { StarRating } from "@/features/bookshelf/StarRating";
import type { LibraryBook } from "@/features/bookshelf/types";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import { isRatingHintSnoozed, needsRatingHint, snoozeRatingHint } from "./rating-hint";
import { StarDemo } from "./StarDemo";
import { whenCalm } from "./when-calm";

/** 준 별이 터지는 움직임(star-rating.module.css)이 끝나고 닫는다(ms) */
const LIT_MS = 560;

/** 방금 추가한 기록 */
type Added = Pick<LibraryBook, "id" | "isbn13" | "year">;

export interface RatingHintHandle {
  /** 책을 추가했다. 화면이 조용해지면 이 책으로 띄운다 */
  added: (entry: Added) => void;
}

interface RatingHintProps {
  ref: Ref<RatingHintHandle>;
  shelfId: string;
  /** 보고 있는 화면. 바뀌면 새로 연 것으로 친다 */
  view: string;
  /** 아직 움직이거나 기다리는 것이 있는지. 창과 시트, CSS 의 움직임은 여기서 따로 살핀다 */
  isBusy: () => boolean;
  /** 지금 있는 방법으로 저장한다 */
  onRate: (book: LibraryBook, rating: number | null) => void;
  /** 닫으면 초점이 갈 곳. 그 전에 초점이 있던 곳이 남아 있으면 거기로 간다 */
  focusTarget: () => HTMLElement | null;
}

/**
 * 별점을 준 적 없는 사람에게 별점을 안내하는 창. 데스크톱에서는 가운데의 창, 휴대폰에서는 바텀시트다.
 * 화면을 열거나 책을 추가했을 때, 조건(rating-hint.ts)에 맞으면 화면이 조용해지기를 기다려(when-calm.ts) 띄운다.
 * 필요한 것은 모두 받아 둔 내 서재의 목록에 있어 서버에 따로 묻지 않는다
 */
export function RatingHint({ ref, shelfId, view, isBusy, onRate, focusTarget }: RatingHintProps) {
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  const [open, setOpen] = useState(false);
  /** 닫히는 동안에도 그대로 둔다 */
  const [book, setBook] = useState<LibraryBook | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  /** 다 열렸는지. 그 전에는 눌리지 않고, 시범도 그 뒤에 시작한다 */
  const [ready, setReady] = useState(false);
  const [touched, setTouched] = useState(false);

  const lastAdded = useRef<Added | null>(null);
  const [round, setRound] = useState(0);
  useImperativeHandle(
    ref,
    () => ({
      added: (entry) => {
        lastAdded.current = entry;
        setRound((n) => n + 1);
      },
    }),
    [],
  );

  const find = useEffectEvent((): LibraryBook | null => {
    const books = keptLibrary(shelfId);
    if (!books || isRatingHintSnoozed() || !needsRatingHint(books)) return null;
    // 목록은 나중에 추가한 책부터다. 같은 책이 여러 해에 있으면 방금 추가한 해의 기록에 준다
    const added = lastAdded.current;
    const row =
      added && books.find((each) => each.isbn13 === added.isbn13 && each.years.includes(added.year));
    return row ? { ...row, id: added.id, year: added.year } : books[0]!;
  });
  const busy = useEffectEvent(isBusy);
  const before = useRef<Element | null>(null);
  const show = useEffectEvent(() => {
    const found = find();
    if (!found) return;
    before.current = document.activeElement;
    setBook(found);
    setRating(null);
    setReady(false);
    setTouched(false);
    setOpen(true);
  });
  useEffect(() => {
    let stop = () => {};
    const wait = () => {
      stop();
      if (!keptLibrary(shelfId)) stop = watchLibrary(wait);
      else if (find())
        stop = whenCalm(
          () => busy(),
          () => show(),
        );
      else stop = () => {};
    };
    wait();
    return () => stop();
  }, [shelfId, view, round]);

  const dismiss = () => {
    if (rating === null) snoozeRatingHint();
    setOpen(false);
  };
  // 연 채로 뒤로 가면 닫은 것과 같다
  const leave = useRef(() => {});
  useLayoutEffect(() => {
    leave.current = () => open && dismiss();
  });
  useLayoutEffect(() => () => leave.current(), [view]);

  useEffect(() => {
    if (!open || rating === null) return;
    const timer = setTimeout(() => setOpen(false), LIT_MS);
    return () => clearTimeout(timer);
  }, [open, rating]);

  const { visit, attach, grab, reset } = useSheet(open, dismiss);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const attachPopup = useCallback(
    (popup: HTMLDivElement | null) => {
      popupRef.current = popup;
      return attach(popup);
    },
    [attach],
  );
  const stopDemo = () => setTouched(true);
  const title = book ? titleOf(book) : "";

  return (
    <Dialog
      key={visit}
      open={open}
      onOpenChange={(next) => !next && dismiss()}
      onOpenChangeComplete={(opened) => {
        setReady(opened);
        if (!opened) reset();
      }}
      // 저절로 뜨는 창이라, 뜨는 순간 화면을 누르던 손이 창을 닫지 않게 한다
      disablePointerDismissal={!ready}
    >
      <DialogContent
        ref={attachPopup}
        showCloseButton={false}
        // 별에 초점을 두면 치고 있던 Enter 나 스페이스가 별점이 된다
        initialFocus={popupRef}
        finalFocus={() => {
          const from = before.current;
          const stays = from instanceof HTMLElement && from !== document.body && from.checkVisibility();
          return stays ? from : focusTarget();
        }}
        overlayClassName={sheetClass.overlay}
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col gap-3 px-0", sheetClass.fit)}
        onPointerDownCapture={stopDemo}
        onKeyDownCapture={stopDemo}
      >
        <SheetHead closeLabel={t("ratingHint.close")} onClose={dismiss} onGrab={grab}>
          <div className="grid gap-1 px-4 text-center">
            <DialogTitle className="text-lg leading-[calc(24/18)] font-bold">
              {t("ratingHint.title")}
            </DialogTitle>
            <DialogDescription className="text-balance [&:lang(ja)]:[word-break:auto-phrase] [&:lang(ko)]:break-keep">
              {t("ratingHint.body")}
            </DialogDescription>
          </div>
        </SheetHead>
        {book && (
          // 낮은 화면(가로로 든 휴대폰)에서는 별이 가려지지 않게 표지를 옆에 둔다
          <div className="grid min-h-0 justify-center justify-items-center gap-2 overflow-y-auto overscroll-contain px-4 pt-1 pb-3 [@media(max-height:480px)]:grid-cols-[auto_auto] [@media(max-height:480px)]:items-center [@media(max-height:480px)]:gap-x-4 [@media(max-height:480px)]:gap-y-0">
            {/* 표지가 없으면 제목을 그리므로 낭독기가 두 번 읽지 않게 한다 */}
            <span aria-hidden className="[@media(max-height:480px)]:row-span-2">
              <BookThumb book={book} className="w-24 [@media(max-height:480px)]:w-12" sizes="96px" />
            </span>
            <p
              lang={langOf(book)}
              className={cn(
                "line-clamp-2 max-w-full text-center text-base leading-snug font-semibold text-balance wrap-anywhere",
                titleFont(title),
              )}
            >
              <BookTitle book={book} />
            </p>
            <div
              className={cn(
                "relative max-w-full [--star-hit:48px] [--star:36px]",
                !ready && "pointer-events-none",
              )}
              onFocus={stopDemo}
            >
              <StarRating
                key={book.id}
                title={title}
                value={rating}
                onRate={(next) => {
                  setRating(next);
                  onRate({ ...book, rating }, next);
                }}
              />
              {ready && <StarDemo stopped={touched} />}
            </div>
          </div>
        )}
        <div className="px-4">
          <Button variant="tonal" size="dialog" className="w-full" onClick={dismiss}>
            {t("ratingHint.close")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
