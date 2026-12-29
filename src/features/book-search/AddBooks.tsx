"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useLayoutEffect, useRef, useState } from "react";
import { noteChanged } from "@/components/fresh-screens";
import { EarlyPress } from "@/components/EarlyPress";
import { AddBookFabIcon } from "@/components/icons";
import { Toast } from "@/components/Toast";
import styles from "@/components/navigation.module.css";
import type { AddedBooks } from "@/features/bookshelf/actions";
import { currentYear, MIN_YEAR } from "@/features/bookshelf/limits";
import { useToast } from "@/features/bookshelf/use-toast";
import { noteAdded } from "@/features/ranking/adding";
import { useT } from "@/i18n/client";
import { useAddBooks } from "./add-books";
import { AddBookDialog } from "./AddBookDialog";

interface AddBooksProps {
  /** 내 책장의 주소 */
  shelfId: string;
  /** 이 틀을 처음 그렸을 때 내 책장에 있던 연도 */
  years: number[];
  /** 그때 연도마다 꽂혀 있던 권수 */
  counts: Readonly<Record<number, number>>;
  /** 주소에 연도가 없을 때 책장이 처음 여는 연도 */
  first: number;
  demo: boolean;
}

/** 책 추가. 휴대폰에서는 내비게이션 바 위에, 그 밖에서는 레일의 맨 위에 있다. 어디서든 내 책장에 꽂는다 */
export function AddBooks({
  shelfId,
  years: initialYears,
  counts: initialCounts,
  first,
  demo,
}: AddBooksProps) {
  const t = useT();
  const link = useAddBooks();
  const pathname = usePathname();
  const params = useSearchParams();
  const inLibrary = params.get("view") === "library";
  const atHome = pathname === `/s/${shelfId}` && !inLibrary;

  /** 내 책장을 아직 열지 않은 채 다른 화면에서 꽂은 연도와, 꽂고 난 권수 */
  const addedCounts = useRef<Record<number, number>>({});
  const [target, setTarget] = useState({ open: false, counts: initialCounts, year: initialYears[0]! });
  const { toast, notify } = useToast();

  const open = () => {
    const shelf = link.myShelf();
    const latest = Math.max(
      ...(shelf?.years ?? initialYears),
      ...Object.keys(addedCounts.current).map(Number),
    );
    // 홈에서는 보고 있는 연도(책이 없어도), 아니면 책장에서 가장 최근 연도.
    // 책장보다 이 버튼이 먼저 붙었으면 책장이 열 연도를 주소에서 읽는다(page.tsx 와 같은 규칙)
    const asked = Number(params.get("year"));
    const opening = Number.isInteger(asked) && asked >= MIN_YEAR && asked <= currentYear() ? asked : first;
    const year = atHome ? (shelf?.year ?? opening) : latest;
    const counts = shelf?.counts ?? { ...initialCounts, ...addedCounts.current };
    setTarget({ open: true, counts, year });
  };

  const added = (result: AddedBooks) => {
    addedCounts.current[result.shelf.year] = result.shelf.books.length;
    const shelf = link.myShelf();
    if (shelf) shelf.keep(result);
    else noteChanged(); // 미리 받아 둔 책장에는 이 책이 없다
  };

  useLayoutEffect(() => {
    link.connect({ open, added });
  });

  const onAdded = (result: AddedBooks) => {
    const { entryIds, skipped, shelf } = result;
    noteAdded(shelfId, shelf);
    const mine = link.myShelf();
    if (atHome && mine) mine.show(result);
    else added(result);
    const skipping = skipped > 0 ? t("add.skipped", { count: skipped }) : "";
    if (!atHome || skipped > 0)
      notify(t("add.done", { year: shelf.year, count: entryIds.length }) + skipping);
  };

  return (
    <>
      <EarlyPress onEarlyPress={open}>
        {(type) => (
          <button
            type={type}
            aria-label={t("add.title")}
            aria-haspopup="dialog"
            title={t("add.title")}
            data-fab
            data-press
            className={styles.fab}
            onClick={open}
          >
            <AddBookFabIcon />
          </button>
        )}
      </EarlyPress>
      <Toast text={toast} className="fixed! bottom-(--toast-bottom) left-[calc(var(--side-nav)+16px)]" />
      <AddBookDialog
        open={target.open}
        onOpenChange={(next) => setTarget((prev) => ({ ...prev, open: next }))}
        year={target.year}
        counts={target.counts}
        demo={demo}
        onAdded={onAdded}
      />
    </>
  );
}
