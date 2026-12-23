"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { AddBookDialog, type PickedBook } from "@/features/book-search/AddBookDialog";

interface AddFromRankProps {
  book: PickedBook;
  year: number;
  currentYear: number;
  signedIn: boolean;
  demo: boolean;
}

/** 순위에서 본 책을 내 책장에 꽂는다. 로그인 전이면 로그인으로 보낸다 */
export function AddFromRank({ book, year, currentYear, signedIn, demo }: AddFromRankProps) {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const label = `${book.title} 내 책장에 꽂기`;
  if (!signedIn) {
    return (
      <Link
        href="/login"
        aria-label={label}
        title="내 책장에 꽂기"
        className={buttonVariants({ variant: "outline", size: "icon-sm" })}
      >
        <Plus aria-hidden />
      </Link>
    );
  }
  return (
    <>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={label}
        title="내 책장에 꽂기"
        onClick={() => setOpen(true)}
      >
        <Plus aria-hidden />
      </Button>
      <span role="status" className="text-xs text-gold empty:hidden">
        {added ? "꽂았습니다" : ""}
      </span>
      <AddBookDialog
        open={open}
        onOpenChange={setOpen}
        defaultYear={year}
        currentYear={currentYear}
        demo={demo}
        preset={book}
        onAdded={() => setAdded(true)}
      />
    </>
  );
}
