"use client";

import { GalleryHorizontal, LayoutList, LoaderCircle, Plus } from "lucide-react";
import Link from "next/link";
import { Activity, useRef, useState } from "react";
import { SourceNote } from "@/components/SourceNote";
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
import { Button, buttonVariants } from "@/components/ui/button";
import { YearBar } from "@/components/YearBar";
import { AccountMenu } from "@/features/account/AccountMenu";
import { AddBookDialog } from "@/features/book-search/AddBookDialog";
import { cn } from "@/lib/utils";
import { rateBook, removeBook } from "./actions";
import styles from "./bookshelf.module.css";
import { CoverFlow, type CoverFlowHandle } from "./CoverFlow";
import { MAX_BOOKS_PER_YEAR } from "./limits";
import { ShareButton } from "./ShareButton";
import { ShelfList } from "./ShelfList";
import type { ShelfBook, ShelfYear } from "./types";
import { useElementSize } from "./use-element-size";
import { useShelfYear } from "./use-shelf-year";
import { useToast } from "./use-toast";

export type ShelfViewKind = "flow" | "list";

interface StandScreenProps {
  shelfId: string;
  years: number[];
  currentYear: number;
  initial: ShelfYear;
  initialView: ShelfViewKind;
  /** 본인 책장이면 이름. 남의 책장이면 null 이고 고칠 수 없다 */
  ownerName: string | null;
  /** 보는 사람의 책장 주소. 로그인하지 않았으면 null */
  viewerHref: string | null;
  demo: boolean;
}

const VIEWS = [
  { kind: "flow", label: "커버플로우로 보기", Icon: GalleryHorizontal },
  { kind: "list", label: "목록으로 보기", Icon: LayoutList },
] as const;

export function StandScreen(props: StandScreenProps) {
  const { shelfId, currentYear, ownerName, viewerHref, demo } = props;
  const isOwner = ownerName !== null;
  const [years, setYears] = useState(props.years);
  const [view, setView] = useState<ShelfViewKind>(props.initialView);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ShelfBook | null>(null);
  const { toast, notify } = useToast();
  const stageRef = useRef<HTMLDivElement>(null);
  const flowRef = useRef<CoverFlowHandle>(null);
  const size = useElementSize(stageRef);
  const { shelf, selected, focusId, waiting, select, prepare, edit, refresh, accept } = useShelfYear({
    shelfId,
    initial: props.initial,
    flow: flowRef,
    isFlowVisible: () => view === "flow",
    onError: notify,
  });

  const changeView = (next: ShelfViewKind) => {
    setView(next);
    const url = new URL(window.location.href);
    url.searchParams.set("view", next);
    window.history.replaceState(null, "", url);
  };

  const rate = async (book: ShelfBook, rating: number | null) => {
    const { year } = shelf;
    const apply = (value: number | null) =>
      edit(year, (books) => books.map((b) => (b.id === book.id ? { ...b, rating: value } : b)));
    apply(rating);
    const result = await rateBook({ entryId: book.id, rating }).catch(() => null);
    if (!result?.ok) {
      notify(result?.message ?? "평점을 저장하지 못했습니다");
      void refresh(year);
    }
  };

  const remove = async (book: ShelfBook) => {
    const { year } = shelf;
    const saving = removeBook({ entryId: book.id }).catch(() => null);
    if (view === "flow") await flowRef.current?.dismiss(book.id);
    edit(year, (books) => books.filter((b) => b.id !== book.id));
    const result = await saving;
    if (!result?.ok) {
      // 서버에 남아 있는 책이 제자리에 다시 꽂힌다
      notify(result?.message ?? "책을 빼지 못했습니다");
      void refresh(year);
    }
  };

  const count = shelf.books.length;
  const full = count >= MAX_BOOKS_PER_YEAR;
  const editing = isOwner ? { onRate: rate, onRemove: setRemoving } : {};

  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between gap-2 bg-background pr-2 pl-4">
        <div className="min-w-0">
          <h1 className="truncate text-base leading-tight font-bold">
            {isOwner ? `${ownerName}님의 책장` : "공개 책장"}
          </h1>
          <p className="text-xs text-muted-foreground tabular-nums" aria-live="polite">
            {shelf.year}년 {count}권{isOwner && full && " · 가득 참"}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <div
            role="group"
            aria-label="보기 방식"
            className="mr-1 flex rounded-full border border-input p-0.5"
          >
            {VIEWS.map(({ kind, label, Icon }) => (
              <button
                key={kind}
                type="button"
                aria-label={label}
                aria-pressed={view === kind}
                title={label}
                onClick={() => changeView(kind)}
                className={cn(
                  "grid h-8 w-9 place-items-center rounded-full text-muted-foreground hover:text-foreground",
                  view === kind && "bg-foreground text-background hover:text-background",
                )}
              >
                <Icon className="size-4" aria-hidden />
              </button>
            ))}
          </div>
          {isOwner && (
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="책 꽂기"
              title="책 꽂기"
              className="rounded-full"
              onClick={() => setAdding(true)}
            >
              <Plus className="size-5" />
            </Button>
          )}
          <ShareButton onCopied={() => notify("책장 주소를 복사했습니다")} />
          {isOwner ? (
            <AccountMenu />
          ) : (
            <Link
              href={viewerHref ?? "/login"}
              className={cn(buttonVariants({ variant: "outline" }), "ml-1 rounded-full")}
            >
              {viewerHref ? "내 책장" : "내 책장 만들기"}
            </Link>
          )}
        </div>
      </header>

      <main ref={stageRef} className={styles.stage} style={{ ["--plank" as string]: "28px" }}>
        <div className={styles.pane} data-hidden={view === "list" ? "" : undefined}>
          {size && (
            <CoverFlow
              shelf={shelf}
              size={{ width: size.width, height: size.height - 28 }}
              focusId={focusId}
              handle={flowRef}
              {...editing}
            />
          )}
          <div className={styles.plank}>
            <SourceNote demo={demo} />
          </div>
        </div>

        <Activity mode={view === "list" ? "visible" : "hidden"}>
          <div className="absolute inset-0 animate-in duration-200 fade-in-0">
            <ShelfList shelf={shelf} demo={demo} {...editing} />
          </div>
        </Activity>

        {count === 0 && !waiting && (
          <div className="absolute inset-0 grid animate-in place-content-center justify-items-center gap-4 px-6 text-center duration-300 fade-in-0">
            <p className="text-lg font-bold">{shelf.year}년 책장이 비어 있습니다</p>
            {isOwner && (
              <Button className="h-10 px-5" onClick={() => setAdding(true)}>
                <Plus aria-hidden />첫 책 꽂기
              </Button>
            )}
          </div>
        )}
        {waiting && (
          <p
            role="status"
            className="absolute inset-x-0 top-1/2 flex justify-center gap-2 text-sm text-muted-foreground"
          >
            <LoaderCircle className="size-5 animate-spin" aria-hidden />
            {selected}년 책장을 불러오는 중
          </p>
        )}
        <p
          role="status"
          className={cn(
            "pointer-events-none absolute inset-x-4 bottom-12 z-10 mx-auto w-fit rounded-lg bg-foreground px-4 py-2 text-center text-sm font-medium text-background transition-opacity",
            !toast && "opacity-0",
          )}
        >
          {toast}
        </p>
      </main>

      <YearBar years={years} selected={selected} onSelect={(year) => void select(year)} onIntent={prepare} />

      {isOwner && (
        <>
          <AddBookDialog
            open={adding}
            onOpenChange={setAdding}
            defaultYear={selected}
            currentYear={currentYear}
            demo={demo}
            onAdded={(entryId, next) => {
              setYears((prev) => [...new Set([...prev, next.year])].sort((a, b) => b - a));
              accept(next, entryId);
            }}
          />
          <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>이 책을 책장에서 뺄까요?</AlertDialogTitle>
                <AlertDialogDescription>
                  「{removing?.title}」의 평점과 읽은 날도 함께 지워집니다
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>그대로 두기</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => {
                    if (removing) void remove(removing);
                    setRemoving(null);
                  }}
                >
                  책 빼기
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </>
  );
}
