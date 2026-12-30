"use client";

import { useCallback, useRef, useState, useTransition, type FormEvent, type MouseEvent } from "react";
import { CheckIcon, ClearIcon, SearchIcon } from "@/components/icons";
import { Bone, BoneLine, LoadingIndicator, Pulse, SkeletonGroup } from "@/components/Loading";
import {
  followVisibleArea,
  isPhone,
  phoneFullScreen,
  phoneStill,
  phoneSurface,
  usePhone,
  wideTop,
} from "@/components/phone-dialog";
import { SourceNote } from "@/components/SourceNote";
import { addHalf, YearSplitButton } from "@/components/YearSplitButton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { addBooks, type AddedBooks } from "@/features/bookshelf/actions";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { currentYear, openYears } from "@/features/bookshelf/limits";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import type { BookSearchItem } from "../books/types";
import { OriginPicker } from "./OriginPicker";
import { useBookSearch } from "./use-book-search";

interface AddBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 이 연도의 책장에 꽂는다 */
  year: number;
  /** 연도마다 꽂은 권수. 없으면 0 */
  counts: Readonly<Record<number, number>>;
  demo: boolean;
  onAdded: (added: AddedBooks) => void;
  /** 닫은 뒤에 초점이 갈 버튼 */
  finalFocus: () => HTMLElement | null;
}

const PLATE = { color: "#4a4038", ink: "#f1ece4" };
/** 검색창 안 양 끝의 버튼 */
const searchButton =
  "relative grid size-[48px] shrink-0 touch-manipulation place-items-center rounded-full state-circle text-muted-foreground -outline-offset-4";

/** 검색해서 여러 권을 고르고, 정해진 연도에 한꺼번에 꽂는다 */
export function AddBookDialog(props: AddBookDialogProps) {
  const phone = usePhone();
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      // 휴대폰에서는 막도 창의 바탕으로 보인다. 자판이 내려가는 사이에 눌러도 닫히지 않게 한다
      disablePointerDismissal={phone}
    >
      <DialogContent
        ref={followVisibleArea}
        finalFocus={props.finalFocus}
        overlayClassName={cn(phoneSurface, phoneStill.overlay)}
        className={cn(
          "flex flex-col [--tallest:640px] sm:max-w-lg",
          phoneFullScreen,
          phoneStill.popup,
          wideTop,
        )}
      >
        <AddBookForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function AddBookForm({ year: initialYear, counts, demo, onAdded, onOpenChange }: AddBookDialogProps) {
  const t = useT();
  const [year, setYear] = useState(initialYear);
  const [picked, setPicked] = useState<BookSearchItem[]>([]);
  const [message, setMessage] = useState("");
  const [adding, startAdd] = useTransition();
  const phone = usePhone();
  const queryRef = useRef<HTMLInputElement>(null);
  /** 창이 생기는 순간 초점을 준다. 휴대폰은 autoFocus 가 하고, 태블릿은 화면이 밀리지 않게 여기서 준다 */
  const attachQuery = useCallback((field: HTMLInputElement | null) => {
    queryRef.current = field;
    if (field && !isPhone()) field.focus({ preventScroll: true });
  }, []);
  const resultsRef = useRef<HTMLDivElement>(null);
  const originsRef = useRef<HTMLDivElement>(null);
  const { origin, shown, searching, search, changeOrigin } = useBookSearch({
    onMessage: setMessage,
    onShow: () => resultsRef.current?.scrollTo(0, 0),
  });
  const items = shown?.items;
  /** 찾은 책이 없을 때 권하는 쪽. ISBN 은 이미 양쪽을 다 찾았다 */
  const other = shown?.origin === "BOOK" ? "FOREIGN" : "BOOK";

  const submit = (event: FormEvent) => {
    event.preventDefault();
    search(queryRef.current?.value ?? "");
  };

  const tryOther = (event: MouseEvent<HTMLButtonElement>) => {
    // 이 버튼은 결과가 오면 사라진다. 자판으로 눌렀으면 초점을 고른 쪽으로 옮긴다
    if (document.activeElement === event.currentTarget)
      originsRef.current?.querySelector<HTMLElement>(`[data-origin=${other}]`)?.focus();
    changeOrigin(other, queryRef.current?.value ?? "");
  };

  /** 글자만 지운다. 찾은 책과 고른 책은 다시 찾을 때까지 남는다 */
  const clear = () => {
    if (!queryRef.current) return;
    queryRef.current.value = "";
    queryRef.current.focus();
  };

  /** 고른 순서대로 꽂히므로 새로 고른 책은 뒤에 붙인다. 검색어를 바꿔도 남는다 */
  const toggle = (item: BookSearchItem) =>
    setPicked((prev) =>
      prev.some(({ isbn13 }) => isbn13 === item.isbn13)
        ? prev.filter(({ isbn13 }) => isbn13 !== item.isbn13)
        : [...prev, item],
    );

  const add = () => {
    setMessage("");
    startAdd(async () => {
      const result = await addBooks({ isbn13s: picked.map(({ isbn13 }) => isbn13), year }).catch(() => null);
      if (result?.ok) {
        onOpenChange(false);
        onAdded(result);
      } else {
        setMessage(result?.message ?? t("error.offline"));
      }
    });
  };

  return (
    <>
      {/*
        줄의 가운데는 닫기 버튼과 같고, 40px 인 국내/외국은 위로 8px 넘어간다. 가장 좁은 휴대폰에서도 다섯 언어가 한 줄에
        들어가게 제목은 폭을 따라 작아진다.
        국내/외국은 창의 정가운데에 선다. 줄의 끝(after)에 제목과 글꼴·폭이 같은 빈칸을 두어 양옆이 같다. 자리가 모자라면 빈칸이
        닫기 버튼의 자리(2.25rem)까지 먼저 줄어 모자란 만큼만 비켜난다. 글자를 크게 키워 그래도 모자랄 때만 제목이 줄어든다
      */}
      <div
        data-title={t("add.title")}
        className="-mt-2 flex h-[40px] shrink-0 items-center text-[length:min(1.125rem,24px,5.4vw)] leading-[calc(24/18)] font-bold after:invisible after:font-heading after:min-w-9 after:flex-[1_99999_auto] after:overflow-hidden after:pr-[8px] after:whitespace-nowrap after:content-[attr(data-title)]"
      >
        <DialogTitle className="min-w-0 flex-auto truncate pr-[8px] text-[length:inherit] leading-[inherit] font-[inherit]">
          {t("add.title")}
        </DialogTitle>
        <DialogDescription className="sr-only">{t("add.help")}</DialogDescription>
        <OriginPicker
          ref={originsRef}
          origin={origin}
          onChange={(next) => changeOrigin(next, queryRef.current?.value ?? "")}
        />
      </div>

      {/* 검색창은 Material 3 처럼 창의 끝에서 12px 을 비운다 */}
      <form
        role="search"
        onSubmit={submit}
        // 고대비 모드에서는 배경색이 사라지므로 투명한 테두리와 초점 표시가 드러난다
        className="-mx-1 flex h-[48px] shrink-0 items-center rounded-full border border-transparent bg-field px-[3px] outline-transparent transition-colors has-[input:focus]:bg-field-focus has-[input:focus]:outline-2"
      >
        {/* 찾는 동안에는 꺼 둔다. 그동안 Enter 를 눌러도 또 찾지 않는다 */}
        <button
          type="submit"
          aria-label={t("add.search")}
          title={t("add.search")}
          disabled={searching}
          className={cn(searchButton, "not-disabled:hover:text-foreground")}
        >
          <SearchIcon />
        </button>
        <input
          ref={attachQuery}
          type="search"
          name="query"
          aria-label={t("add.query")}
          placeholder={t("add.query")}
          required
          maxLength={100}
          autoFocus={phone}
          enterKeyHint="search"
          className="peer h-full min-w-0 flex-1 appearance-none bg-transparent px-[4px] text-base outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
        />
        <button
          type="button"
          aria-label={t("add.clear")}
          title={t("add.clear")}
          // 초점을 가져오지 않아 자판이 그대로 있다
          onMouseDown={(event) => event.preventDefault()}
          onClick={clear}
          className={cn(searchButton, "hover:text-foreground peer-placeholder-shown:hidden")}
        >
          <ClearIcon filled />
        </button>
      </form>

      <div
        className={cn(
          // 데스크톱에서도 휴대폰처럼 검색창에서 12px 아래에 시작한다
          "relative -mx-4 -mt-1 flex min-h-0 flex-1 flex-col phone:mt-0",
          // 찾기 시작하면 권수가 달라져도 창의 높이가 그대로다(창의 max-h 까지 채운다)
          (shown || searching) && "basis-[640px]",
        )}
      >
        <div
          ref={resultsRef}
          aria-busy={searching}
          className={cn(
            // 고른 줄의 배경은 끝에서 8px, 표지는 제목과 같은 16px 에서 시작한다
            "min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 transition-opacity",
            phoneStill.list,
            // 새 결과를 기다리는 동안 옛 결과를 흐리게 둔다. 금방 오면 깜빡이지 않는다
            searching && items && "opacity-50 delay-200",
          )}
        >
          {searching && !items && <ResultsSkeleton />}
          {items?.length === 0 && (
            <div className="flex flex-col items-center gap-4 py-8">
              <p className="text-center text-muted-foreground">{t("add.nothing")}</p>
              {!shown?.anyOrigin && (
                <Button
                  variant="tonal"
                  className="h-[40px] touch-target rounded-full px-5"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={tryOther}
                >
                  {t(other === "BOOK" ? "add.tryKorean" : "add.tryForeign")}
                </Button>
              )}
            </div>
          )}
          {items && items.length > 0 && (
            <ul aria-label={t("add.results")} className="animate-in duration-200 fade-in-0">
              {items.map((item) => {
                const selected = picked.some(({ isbn13 }) => isbn13 === item.isbn13);
                return (
                  <li key={item.isbn13}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      disabled={adding}
                      onClick={() => {
                        toggle(item);
                        // 꽂기 버튼이 보이게 자판을 내린다
                        queryRef.current?.blur();
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg p-2 text-left -outline-offset-2 hover:bg-accent",
                        selected && "bg-secondary-container",
                      )}
                    >
                      <BookThumb
                        book={{ ...item, ...PLATE, coverUrl: item.coverUrl || null }}
                        className="w-10"
                        sizes="40px"
                      />
                      <span className="min-w-0 flex-1">
                        <span lang="ko" className={cn("line-clamp-2 font-semibold", titleFont(item.title))}>
                          {item.title}
                        </span>
                        <span lang="ko" className="line-clamp-1 text-xs text-muted-foreground">
                          {[item.author, item.publisher, item.publishedOn.slice(0, 4)]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      </span>
                      {selected && <CheckIcon className="shrink-0 text-gold light:text-primary" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        {searching && items && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <LoadingIndicator contained label={t("common.loading")} />
          </div>
        )}
      </div>

      {message && (
        <p role="alert" className="text-destructive">
          {message}
        </p>
      )}

      {picked.length > 0 && (
        <div className="border-t pt-4">
          {/* 고른 책을 모두 빼면 사라지지만 고른 연도는 창을 닫을 때까지 남는다 */}
          <YearSplitButton
            label={t("add.many", { year, count: picked.length })}
            years={openYears(currentYear(), counts, initialYear)}
            selected={year}
            counts={counts}
            busy={adding}
            onSelect={(next) => {
              setYear(next);
              setMessage("");
            }}
          >
            <Button className={addHalf} onClick={add} busy={adding}>
              {t("add.count", { count: picked.length })}
            </Button>
          </YearSplitButton>
        </div>
      )}
      <SourceNote demo={demo} />
    </>
  );
}

/** 처음 찾는 동안. 결과 한 줄과 높이가 같다 */
const ResultsSkeleton = () => (
  <SkeletonGroup>
    {Array.from({ length: 6 }, (_, i) => (
      <Pulse key={i} index={i} className="flex items-center gap-3 p-2">
        <Bone className="h-15 w-10 shrink-0 rounded-[3px]!" />
        <div className="min-w-0 flex-1">
          <BoneLine width="60%" height={14} />
          <BoneLine width="40%" height={10} className="text-xs" />
        </div>
      </Pulse>
    ))}
  </SkeletonGroup>
);
