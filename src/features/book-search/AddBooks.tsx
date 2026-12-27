"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { AddBookIcon } from "@/components/icons";
import { Toast } from "@/components/Toast";
import styles from "@/components/toolbar.module.css";
import type { AddedBooks } from "@/features/bookshelf/actions";
import { useToast } from "@/features/bookshelf/use-toast";
import { useT } from "@/i18n/client";
import { useAddBooks } from "./add-books";
import { AddBookDialog } from "./AddBookDialog";

interface AddBooksProps {
  /** 내 책장의 주소 */
  shelfId: string;
  /** 이 틀을 처음 그렸을 때 내 책장에 있던 연도 */
  years: number[];
  demo: boolean;
}

/** 툴바 옆의 책 꽂기. 이웃의 책장을 보고 있어도, 어디서든 내 책장에 꽂는다 */
export function AddBooks({ shelfId, years: initialYears, demo }: AddBooksProps) {
  const t = useT();
  const link = useAddBooks();
  const pathname = usePathname();
  const inLibrary = useSearchParams().get("view") === "library";
  const onMyShelf = pathname === `/s/${shelfId}`;
  const atHome = onMyShelf && !inLibrary;
  /** 이웃의 책장을 보는 중. 어느 책장에 꽂히는지 창과 알림에 적는다 */
  const visiting = pathname.startsWith("/s/") && !onMyShelf;

  /** 내 책장을 아직 열지 않은 채 다른 화면에서 꽂은 연도 */
  const addedYears = useRef<number[]>([]);
  const [target, setTarget] = useState({ open: false, years: initialYears, year: initialYears[0]! });
  const { toast, notify } = useToast();

  const open = () => {
    const shelf = link.myShelf();
    const years = [...new Set([...(shelf?.years ?? initialYears), ...addedYears.current])];
    years.sort((a, b) => b - a);
    // 홈에서는 보고 있는 연도(책이 없어도), 아니면 책장에서 가장 최근 연도
    const year = atHome && shelf ? shelf.year : years[0]!;
    if (!years.includes(year)) years.push(year);
    years.sort((a, b) => b - a);
    setTarget({ open: true, years, year });
  };

  const added = (result: AddedBooks) => {
    addedYears.current.push(result.shelf.year);
    link.myShelf()?.keep(result);
  };

  useLayoutEffect(() => {
    link.connect({ open, added });
  });

  const onAdded = (result: AddedBooks) => {
    const { entryIds, skipped, shelf } = result;
    const mine = link.myShelf();
    if (atHome && mine) mine.show(result);
    else added(result);
    const skipping = skipped > 0 ? t("add.skipped", { count: skipped }) : "";
    if (!atHome || skipped > 0)
      notify(
        t(visiting ? "add.doneMine" : "add.done", { year: shelf.year, count: entryIds.length }) + skipping,
      );
  };

  return (
    <>
      <button
        type="button"
        aria-label={t("add.title")}
        aria-haspopup="dialog"
        title={t("add.title")}
        className={styles.fab}
        onClick={open}
      >
        <AddBookIcon onLight />
      </button>
      <Toast text={toast} className="fixed! bottom-[calc(var(--dock)+16px)]" />
      <AddBookDialog
        open={target.open}
        onOpenChange={(next) => setTarget((prev) => ({ ...prev, open: next }))}
        year={target.year}
        years={target.years}
        visiting={visiting}
        demo={demo}
        onAdded={onAdded}
      />
    </>
  );
}
