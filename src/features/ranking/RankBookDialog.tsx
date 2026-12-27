"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { AddBookIcon, CheckIcon } from "@/components/icons";
import { SourceNote } from "@/components/SourceNote";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { BookByline, BookTitle } from "@/features/books/PendingBook";
import { useBookTitle } from "@/features/books/use-book-title";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import type { RankItem } from "./ranking-data";

/** 책을 내 독서기록부에 추가하는 일이 어디까지 왔는지 */
export type Adding = { state: "idle" | "saving" | "added" } | { state: "failed"; message: string };

interface RankBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 닫으면 초점이 돌아갈 카드 */
  opener: RefObject<HTMLElement | null>;
  item: RankItem;
  adding: Adding;
  onAdd: () => void;
  signedIn: boolean;
  demo: boolean;
}

const wide = "h-auto min-h-[48px] w-full gap-2 py-2 text-base whitespace-normal";

/**
 * 어워드에서 누른 책. 데스크톱에서는 가운데의 창, 휴대폰에서는 바텀시트다.
 * 예스24 상품 링크는 약관상 책마다 있어야 하고, 시트가 화면의 출처 문구를 덮으므로 안에도 적는다
 */
export function RankBookDialog(props: RankBookDialogProps) {
  const { open, onOpenChange, opener, item, adding, onAdd, signedIn, demo } = props;
  const { book, aladinUrl } = item;
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  const close = () => onOpenChange(false);
  const { attach, grab } = useSheet(open, close);
  const added = adding.state === "added";
  const failed = adding.state === "failed" ? adding.message : "";
  const stores = [
    { name: t("store.yes24"), href: book.link },
    { name: t("store.aladin"), href: aladinUrl },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={attach}
        finalFocus={opener}
        overlayClassName={sheetClass.overlay}
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col gap-4 px-0", sheetClass.fit)}
      >
        <SheetHead closeLabel={t("common.close")} onClose={close} onGrab={grab}>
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
            </div>
          </div>
        </SheetHead>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 py-1">
          {signedIn ? (
            <Button
              variant={added ? "tonal" : "default"}
              className={cn(
                wide,
                "aria-disabled:pointer-events-none",
                adding.state === "saving" && "opacity-50",
              )}
              // 꺼진 동안에도 초점을 잃지 않는다
              focusableWhenDisabled
              disabled={added}
              busy={adding.state === "saving"}
              onClick={onAdd}
            >
              <span className="flex items-center justify-center gap-2">
                {added ? <CheckIcon className="text-gold" /> : <AddBookIcon onLight />}
                {t(added ? "awards.added" : "awards.add")}
              </span>
            </Button>
          ) : (
            <Link href="/login" className={cn(buttonVariants(), wide)}>
              <AddBookIcon onLight />
              {t("awards.add")}
            </Link>
          )}
          <p role="status" className="sr-only">
            {added ? t("awards.added") : ""}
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
          <div className="mt-2 grid grid-cols-2 gap-2">
            {stores.map(({ name, href }) => (
              <a
                key={name}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t("store.view", { store: name })}
                className={cn(buttonVariants({ variant: "outline" }), wide)}
              >
                {name}
              </a>
            ))}
          </div>
        </div>
        <SourceNote demo={demo} className="px-4" />
      </DialogContent>
    </Dialog>
  );
}
