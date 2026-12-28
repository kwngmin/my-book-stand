"use client";

import Link from "next/link";
import type { ComponentProps, RefObject } from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { CheckIcon } from "@/components/icons";
import { StoreLinks } from "@/components/StoreLinks";
import { YearSelect } from "@/components/YearSelect";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { BookByline, BookTitle } from "@/features/books/PendingBook";
import { useBookTitle } from "@/features/books/use-book-title";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import type { AddStatus } from "./adding";
import type { RankItem } from "./ranking-data";

interface RankBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 닫으면 초점이 돌아갈 카드 */
  opener: RefObject<HTMLElement | null>;
  /** 아직 아무것도 누르지 않았으면 null */
  item: RankItem | null;
  /** 고를 수 있는 연도. 최근 연도부터 */
  years: readonly number[];
  /** 담길 연도 */
  year: number;
  /** 연도마다 이 책을 추가할 수 있는지 */
  statuses: Readonly<Record<number, AddStatus>>;
  onYear: (year: number) => void;
  onAdd: () => void;
  signedIn: boolean;
}

/**
 * Material 3 의 split button 처럼 둘 사이를 2px 띄우고, 바깥 모서리는 둥글게, 맞닿는 모서리는 4px 로 둔다.
 * 마우스를 올리거나 누르면 12px, 목록이 열려 있으면 연도 쪽이 다 둥글어진다.
 * 바깥 모서리를 9999px 로 쓰면 CSS 가 네 모서리를 함께 줄여 안쪽의 4px 이 사라지므로 높이의 절반을 쓴다
 */
const half =
  "relative h-auto min-h-[48px] py-2 text-base whitespace-normal focus-visible:z-10 active:not-aria-[haspopup]:translate-y-0";
const yearHalf =
  "rounded-l-[24px] rounded-r-[4px] pr-[36px] pl-[20px] tabular-nums whitespace-nowrap active:rounded-r-[12px] aria-expanded:rounded-r-[24px] pointer-fine:hover:not-aria-expanded:rounded-r-[12px]";
const addHalf =
  "min-w-0 flex-1 gap-2 rounded-l-[4px] rounded-r-[24px] px-[16px] active:rounded-l-[12px] pointer-fine:hover:rounded-l-[12px]";

/** 추가한 연도. 다크에서는 tonal 과 같은 색이다 */
const addedTint =
  "bg-tertiary-container text-tertiary-container-foreground light:hover:bg-tertiary-container light:aria-expanded:bg-tertiary-container";

/**
 * 어워드에서 누른 책. 데스크톱에서는 가운데의 창, 휴대폰에서는 바텀시트다.
 * 닫혀 있을 때도 늘 그려 둔다. 열린 채로 처음 만들면 시작하는 자리가 없어 올라오는 움직임 없이 나타난다.
 * 예스24 상품 링크는 약관상 책마다 있어야 한다. 출처 문구는 화면(PageNote)에 있다
 */
export function RankBookDialog(props: RankBookDialogProps) {
  const { open, onOpenChange, opener, item } = props;
  const { visit, attach, grab } = useSheet(open, () => onOpenChange(false));
  return (
    <Dialog key={visit} open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={attach}
        finalFocus={opener}
        overlayClassName={sheetClass.overlay}
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col gap-4 px-0", sheetClass.fit)}
      >
        {item && <RankBook {...props} item={item} onGrab={grab} />}
      </DialogContent>
    </Dialog>
  );
}

interface RankBookProps extends RankBookDialogProps {
  item: RankItem;
  onGrab: ComponentProps<typeof SheetHead>["onGrab"];
}

function RankBook({
  open,
  item,
  years,
  year,
  statuses,
  onYear,
  onAdd,
  onOpenChange,
  signedIn,
  onGrab,
}: RankBookProps) {
  const { book, aladinUrl } = item;
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  const status = statuses[year] ?? { state: "idle" };
  const saving = status.state === "saving";
  const failed = status.state === "failed" ? status.message : "";
  const settled = { added: t("awards.added"), full: t("awards.full") };
  const settledIn = (each: AddStatus | undefined) =>
    each?.state === "added" || each?.state === "full" ? settled[each.state] : "";
  const done = settledIn(status);
  const variant = done ? "tonal" : "default";
  const tint = status.state === "added" && addedTint;

  return (
    <>
      <SheetHead closeLabel={t("common.close")} onClose={() => onOpenChange(false)} onGrab={onGrab}>
        {/* 데스크톱에서는 닫기 버튼을 비켜난다 */}
        <div className="flex items-center gap-4 pr-12 pl-4 phone:pr-4">
          <BookThumb book={book} className="w-20 [@media(max-height:480px)]:w-14" sizes="80px" />
          <div className="grid min-w-0 gap-1">
            <DialogTitle
              lang={langOf(book)}
              className={cn(
                "line-clamp-3 text-lg leading-[calc(24/18)] font-bold wrap-anywhere",
                titleFont(titleOf(book)),
              )}
            >
              <BookTitle book={book} />
            </DialogTitle>
            <p lang="ko" className="line-clamp-2 text-muted-foreground">
              <BookByline book={book}>{book.author}</BookByline>
            </p>
            <StoreLinks
              title={titleOf(book)}
              yes24Url={book.link}
              aladinUrl={aladinUrl}
              className="-mb-3 -ml-[14px] h-[48px] flex-nowrap gap-2"
            />
          </div>
        </div>
      </SheetHead>
      <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-1">
        <div role="group" aria-label={t("awards.add", { year })} className="flex gap-[2px]">
          <YearSelect
            years={years}
            selected={year}
            notes={Object.fromEntries(years.map((each) => [each, settledIn(statuses[each])]))}
            visible={open}
            // 저장하는 동안에는 바꾸지 않는다. 실패하면 그 연도에서 알린다
            disabled={saving}
            stacked
            look={{
              button: cn(buttonVariants({ variant }), half, yearHalf, tint),
              arrow: "right-[10px] size-[24px]",
              align: 0,
            }}
            onSelect={onYear}
          />
          {signedIn ? (
            <Button
              variant={variant}
              className={cn(half, addHalf, tint, "aria-disabled:pointer-events-none", saving && "opacity-50")}
              // 꺼진 동안에도 초점을 잃지 않는다
              focusableWhenDisabled
              disabled={done !== ""}
              busy={saving}
              onClick={onAdd}
            >
              <span className="flex items-center justify-center gap-2">
                {status.state === "added" && <CheckIcon className="text-tertiary" />}
                {done || t("awards.addHere")}
              </span>
            </Button>
          ) : (
            <Link href="/login" className={cn(buttonVariants(), half, addHalf)}>
              {t("awards.addHere")}
            </Link>
          )}
        </div>
        <p role="status" className="sr-only">
          {done}
        </p>
        {/* 글이 나올 때 아래가 한 번에 밀리지 않게 높이를 천천히 연다 */}
        <div
          className={cn(
            "grid transition-[grid-template-rows] duration-200 motion-reduce:transition-none",
            failed ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
          )}
        >
          <p role="alert" className="min-h-0 overflow-hidden text-destructive">
            {failed && <span className="block pt-2">{failed}</span>}
          </p>
        </div>
      </div>
    </>
  );
}
