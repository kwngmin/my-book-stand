"use client";

import { useRef, useState, useTransition, type FormEvent, type MouseEvent } from "react";
import { CheckIcon, CloseIcon, SearchIcon } from "@/components/icons";
import { Bone, BoneLine, LoadingIndicator, Pulse, SkeletonGroup } from "@/components/Loading";
import { followVisibleArea, phoneFullScreen, phoneSurface, usePhone } from "@/components/phone-dialog";
import { SourceNote } from "@/components/SourceNote";
import { yearPill, YearPillArrow } from "@/components/YearPill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addBooks, type AddedBooks } from "@/features/bookshelf/actions";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import type { BookSearchItem } from "../books/types";
import { OriginPicker } from "./OriginPicker";
import { useBookSearch } from "./use-book-search";

export type PickedBook = Pick<BookSearchItem, "isbn13" | "title" | "author"> & { coverUrl: string | null };

interface AddBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 이 연도의 책장에 꽂는다 */
  year: number;
  /** 고를 수 있는 연도. 없으면 연도를 바꿀 수 없다 */
  years?: number[];
  /** 이웃의 책장 위에 뜬 창인지. 내 책장에 꽂힌다고 적는다 */
  visiting?: boolean;
  demo: boolean;
  /** 순위에서 온 책처럼 이미 고른 책. 있으면 검색을 건너뛴다 */
  preset?: PickedBook;
  onAdded: (added: AddedBooks) => void;
}

const PLATE = { color: "#4a4038", ink: "#f1ece4" };
/** 검색창 안 양 끝의 버튼 */
const searchButton =
  "grid size-[48px] shrink-0 touch-manipulation place-items-center rounded-full text-muted-foreground -outline-offset-4";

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
        overlayClassName={phoneSurface}
        className={cn("flex max-h-[min(640px,calc(100dvh-2rem))] flex-col sm:max-w-lg", phoneFullScreen)}
      >
        <AddBookForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function AddBookForm({
  year: initialYear,
  years,
  visiting = false,
  demo,
  preset,
  onAdded,
  onOpenChange,
}: AddBookDialogProps) {
  const t = useT();
  const [year, setYear] = useState(initialYear);
  const [picked, setPicked] = useState<PickedBook[]>(preset ? [preset] : []);
  const [message, setMessage] = useState("");
  const [adding, startAdd] = useTransition();
  const queryRef = useRef<HTMLInputElement>(null);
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
      {years ? (
        // 닫기 버튼을 비켜난다
        <div className="-my-1 flex shrink-0 items-center gap-3 pr-10">
          <DialogTitle>{t("add.title")}</DialogTitle>
          {!visiting && <DialogDescription className="sr-only">{t("add.help")}</DialogDescription>}
          <span className="relative min-w-0">
            <select
              aria-label={t("add.year")}
              value={year}
              disabled={adding}
              onChange={(event) => {
                setYear(Number(event.target.value));
                setMessage("");
              }}
              className={cn(yearPill, "max-w-full appearance-none")}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {t("year.value", { year: y })}
                </option>
              ))}
            </select>
            <YearPillArrow />
          </span>
        </div>
      ) : (
        <DialogHeader>
          <DialogTitle>{t("add.title")}</DialogTitle>
          <DialogDescription>{t("add.toYear", { year })}</DialogDescription>
        </DialogHeader>
      )}

      {visiting && (
        <DialogDescription className="-mt-1 shrink-0">{t("add.toYear", { year })}</DialogDescription>
      )}

      {!preset && (
        // 검색창은 Material 3 처럼 창의 끝에서 12px 을 비운다. 가로로 든 휴대폰은 낮으므로 한 줄에 둔다
        <div className="-mx-1 grid shrink-0 grid-cols-1 items-center gap-3 [@media(max-height:480px)_and_(min-width:540px)]:grid-cols-2">
          <form
            role="search"
            onSubmit={submit}
            // 고대비 모드에서는 배경색이 사라지므로 투명한 테두리와 초점 표시가 드러난다
            className="flex h-[56px] shrink-0 items-center rounded-full border border-transparent bg-field px-[3px] outline-transparent transition-colors has-[input:focus]:bg-field-focus has-[input:focus]:outline-2"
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
              ref={queryRef}
              type="search"
              name="query"
              aria-label={t("add.query")}
              placeholder={t("add.query")}
              required
              maxLength={100}
              autoFocus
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
              <CloseIcon />
            </button>
          </form>
          <OriginPicker
            ref={originsRef}
            origin={origin}
            onChange={(next) => changeOrigin(next, queryRef.current?.value ?? "")}
          />
        </div>
      )}

      <div
        className={cn(
          "relative -mx-4 flex min-h-0 flex-1 flex-col",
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
            // 새 결과를 기다리는 동안 옛 결과를 흐리게 둔다. 금방 오면 깜빡이지 않는다
            searching && items && "opacity-50 delay-200",
          )}
        >
          {searching && !items && <ResultsSkeleton />}
          {preset && (
            <div className="flex items-center gap-3 px-2">
              <BookThumb book={{ ...preset, ...PLATE }} className="w-12" sizes="48px" />
              <div className="min-w-0">
                <p lang="ko" className={cn("line-clamp-2 font-semibold", titleFont(preset.title))}>
                  {preset.title}
                </p>
                <p lang="ko" className="line-clamp-1 text-xs text-muted-foreground">
                  {preset.author}
                </p>
              </div>
            </div>
          )}
          {!preset && items?.length === 0 && (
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
          {!preset && items && items.length > 0 && (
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
                        selected && "bg-accent",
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
                      {selected && <CheckIcon className="shrink-0 text-gold" />}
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
          <Button
            className="h-auto min-h-[48px] w-full py-2 text-base whitespace-normal"
            onClick={add}
            busy={adding}
          >
            {preset ? t("add.one", { year }) : t("add.many", { year, count: picked.length })}
          </Button>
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
