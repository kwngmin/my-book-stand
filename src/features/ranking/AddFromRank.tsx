"use client";

import Link from "next/link";
import { useState } from "react";
import { AddBookIcon } from "@/components/icons";
import { Button, buttonVariants } from "@/components/ui/button";
import { useAddBooks } from "@/features/book-search/add-books";
import { AddBookDialog, type PickedBook } from "@/features/book-search/AddBookDialog";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

interface AddFromRankProps {
  book: PickedBook;
  year: number;
  signedIn: boolean;
  demo: boolean;
}

/** 보이는 크기는 40px, 누르는 자리는 48px */
const round = "touch-target size-10 rounded-full";

/** 순위에서 본 책을 내 책장에 꽂는다. 로그인 전이면 로그인으로 보낸다 */
export function AddFromRank({ book, year, signedIn, demo }: AddFromRankProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const addBooks = useAddBooks();
  const label = t("awards.addBook", { title: book.title });
  if (!signedIn) {
    return (
      <Link
        href="/login"
        aria-label={label}
        title={t("awards.add")}
        className={cn(buttonVariants({ variant: "outline", size: "icon" }), round)}
      >
        <AddBookIcon />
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
        title={t("awards.add")}
        onClick={() => setOpen(true)}
      >
        <AddBookIcon />
      </Button>
      <span role="status" className="text-xs text-gold empty:hidden">
        {added ? t("awards.added") : ""}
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
