"use client";

import { useState, type ComponentProps } from "react";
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
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { titleFont } from "@/lib/fonts";
import { cn } from "@/lib/utils";
import type { ShelfBook } from "./types";

interface RemoveBookDialogProps {
  /** 뺄 책. 없으면 닫혀 있다 */
  book: ShelfBook | null;
  onClose: () => void;
  onConfirm: (book: ShelfBook) => void;
  finalFocus: ComponentProps<typeof AlertDialogContent>["finalFocus"];
}

/** 책을 빼기 전에 한 번 더 묻는다 */
export function RemoveBookDialog({ book, onClose, onConfirm, finalFocus }: RemoveBookDialogProps) {
  const t = useT();
  const { titleOf, langOf } = useBookTitle();
  // 창이 닫히는 동안에도 책 이름을 그대로 둔다
  const [asked, setAsked] = useState(book);
  if (book && book !== asked) setAsked(book);
  const lost = [
    t("rating.name"),
    asked?.finishedOn && t("remove.finishedOn"),
    asked?.memo && t("memo.title").toLocaleLowerCase(),
  ]
    .filter(Boolean)
    .join(t("common.listJoin"));
  const title = asked ? titleOf(asked) : "";
  return (
    <AlertDialog open={book !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent finalFocus={finalFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("remove.title")}</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            {t.rich("remove.body", {
              title: (
                <span lang={asked ? langOf(asked) : undefined} className={cn("font-bold", titleFont(title))}>
                  {title}
                </span>
              ),
              lost,
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("common.keep")}</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (book) onConfirm(book);
              onClose();
            }}
          >
            {t("remove.confirm")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
