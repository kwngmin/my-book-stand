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
  // 창이 닫히는 동안에도 책 이름을 그대로 둔다
  const [asked, setAsked] = useState(book);
  if (book && book !== asked) setAsked(book);
  const lost = ["평점", asked?.finishedOn && "읽은 날", asked?.memo && "메모"].filter(Boolean).join(" · ");
  return (
    <AlertDialog open={book !== null} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent finalFocus={finalFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>이 책을 책장에서 뺄까요?</AlertDialogTitle>
          <AlertDialogDescription className="wrap-anywhere">
            「<span className={cn("font-bold", titleFont(asked?.title ?? ""))}>{asked?.title}</span>」의{" "}
            {lost}도 함께 지워집니다
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>그대로 두기</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (book) onConfirm(book);
              onClose();
            }}
          >
            책 빼기
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
