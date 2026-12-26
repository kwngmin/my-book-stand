"use client";

import Link from "next/link";
import { useState } from "react";
import { AddIcon } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAddBooks } from "@/features/book-search/add-books";
import { AddBookDialog, type PickedBook } from "@/features/book-search/AddBookDialog";
import { cn } from "@/lib/utils";

interface AddFromRankProps {
  book: PickedBook;
  year: number;
  signedIn: boolean;
  demo: boolean;
}

/** 보이는 크기는 40px, 누르는 자리는 48px */
const round = "relative size-10 rounded-full before:absolute before:-inset-1";

/** 순위에서 본 책을 내 책장에 꽂는다. 로그인 전이면 로그인으로 보낸다 */
export function AddFromRank({ book, year, signedIn, demo }: AddFromRankProps) {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const addBooks = useAddBooks();
  const label = `${book.title} 내 책장에 꽂기`;
  if (!signedIn) {
    return (
      <Link
        href="/login"
        aria-label={label}
        title="내 책장에 꽂기"
        className={cn(buttonVariants({ variant: "outline", size: "icon" }), round)}
      >
        <AddIcon />
      </Link>
    );
  }
  return (
    <>
      <Button
        variant="outline"
        size="icon"
        className={round}
        aria-label={label}
        title="내 책장에 꽂기"
        onClick={() => setOpen(true)}
      >
        <AddIcon />
      </Button>
      <span role="status" className="text-xs text-gold empty:hidden">
        {added ? "꽂았습니다" : ""}
      </span>
      <AddBookDialog
        open={open}
        onOpenChange={setOpen}
        year={year}
        demo={demo}
        preset={book}
        onAdded={(result) => {
          setAdded(true);
          addBooks.added(result);
        }}
      />
    </>
  );
}
