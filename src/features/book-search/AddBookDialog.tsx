"use client";

import { Check, LoaderCircle, Search } from "lucide-react";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { SourceNote } from "@/components/SourceNote";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { addBook, searchForBooks } from "@/features/bookshelf/actions";
import { BookThumb } from "@/features/bookshelf/BookThumb";
import type { ShelfYear } from "@/features/bookshelf/types";
import { cn } from "@/lib/utils";
import type { BookSearchItem } from "../books/types";

export type PickedBook = Pick<BookSearchItem, "isbn13" | "title" | "author"> & { coverUrl: string | null };

interface AddBookDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 이 연도의 책장에 꽂는다 */
  year: number;
  demo: boolean;
  /** 순위에서 온 책처럼 이미 고른 책. 있으면 검색을 건너뛴다 */
  preset?: PickedBook;
  onAdded: (entryId: string, shelf: ShelfYear) => void;
}

const PLATE = { color: "#4a4038", ink: "#f1ece4" };
const field = "h-10 rounded-lg border border-input bg-background px-3 text-base sm:text-sm phone:text-base";

/** 휴대폰에서는 화면을 다 쓴다. 자판이 가리지 않는 자리(--view-*)에 맞추고 카메라와 홈 막대를 비켜난다 */
const phoneLayout = [
  "phone:top-(--view-top,0px) phone:left-0 phone:h-(--view-height,100dvh) phone:max-h-none phone:max-w-none",
  "phone:translate-x-0 phone:translate-y-0 phone:gap-3 phone:rounded-none phone:ring-0",
  "phone:pt-[max(1rem,env(safe-area-inset-top))] phone:pb-[max(0.75rem,var(--view-bottom,env(safe-area-inset-bottom)))]",
  "phone:pr-[max(1rem,env(safe-area-inset-right))] phone:pl-[max(1rem,env(safe-area-inset-left))]",
  "phone:*:data-[slot=dialog-close]:top-[max(0.5rem,env(safe-area-inset-top))]",
  "phone:*:data-[slot=dialog-close]:right-[max(0.5rem,env(safe-area-inset-right))]",
  "phone:*:data-[slot=dialog-close]:size-10",
  "phone:data-open:slide-in-from-bottom-6 phone:data-open:zoom-in-100",
  "phone:data-closed:slide-out-to-bottom-6 phone:data-closed:zoom-out-100",
];

/** 자판이 올라와도 창의 높이(dvh)는 그대로다. 실제로 보이는 자리를 재서 창에 알린다 */
function followVisibleArea(popup: HTMLDivElement | null) {
  const view = window.visualViewport;
  if (!popup || !view) return;
  const fit = () => {
    if (view.scale > 1.01) return; // 손가락으로 확대한 것은 자판이 아니다
    popup.style.setProperty("--view-top", `${view.offsetTop}px`);
    popup.style.setProperty("--view-height", `${view.height}px`);
    // 자판이 홈 막대를 덮고 있으면 비울 필요가 없다
    if (window.innerHeight - view.height > 100) popup.style.setProperty("--view-bottom", "0px");
    else popup.style.removeProperty("--view-bottom");
  };
  fit();
  view.addEventListener("resize", fit);
  view.addEventListener("scroll", fit);
  return () => {
    view.removeEventListener("resize", fit);
    view.removeEventListener("scroll", fit);
  };
}

/** 검색해서 고르고, 정해진 연도에 꽂는다 */
export function AddBookDialog(props: AddBookDialogProps) {
  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent
        ref={followVisibleArea}
        className={cn("flex max-h-[min(640px,calc(100dvh-2rem))] flex-col sm:max-w-lg", phoneLayout)}
      >
        <AddBookForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function AddBookForm({ year, demo, preset, onAdded, onOpenChange }: AddBookDialogProps) {
  const [items, setItems] = useState<BookSearchItem[] | null>(null);
  const [picked, setPicked] = useState<PickedBook | null>(preset ?? null);
  const [message, setMessage] = useState("");
  const [searching, startSearch] = useTransition();
  const [adding, startAdd] = useTransition();
  const queryRef = useRef<HTMLInputElement>(null);

  const search = (event: FormEvent) => {
    event.preventDefault();
    const query = queryRef.current?.value ?? "";
    setMessage("");
    startSearch(async () => {
      const result = await searchForBooks({ query }).catch(() => null);
      if (result?.ok) {
        setItems(result.items);
        setPicked(null);
      } else {
        setMessage(result?.message ?? "연결이 끊겼습니다. 다시 시도해 주세요");
      }
    });
  };

  const add = () => {
    if (!picked) return;
    setMessage("");
    startAdd(async () => {
      const result = await addBook({ isbn13: picked.isbn13, year }).catch(() => null);
      if (result?.ok) {
        onOpenChange(false);
        onAdded(result.entryId, result.shelf);
      } else {
        setMessage(result?.message ?? "연결이 끊겼습니다. 다시 시도해 주세요");
      }
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>책 꽂기</DialogTitle>
        <DialogDescription>
          {preset ? `내 책장의 ${year}년에 꽂힙니다` : `${year}년에 꽂을 책을 찾습니다`}
        </DialogDescription>
      </DialogHeader>

      {!preset && (
        <form onSubmit={search} className="flex gap-2" role="search">
          <input
            ref={queryRef}
            type="search"
            name="query"
            aria-label="제목, 저자, ISBN"
            placeholder="제목, 저자, ISBN"
            required
            maxLength={100}
            autoFocus
            enterKeyHint="search"
            className={cn(field, "min-w-0 flex-1")}
          />
          <Button type="submit" className="h-10 px-4" disabled={searching}>
            {searching ? <LoaderCircle className="animate-spin" aria-hidden /> : <Search aria-hidden />}
            찾기
          </Button>
        </form>
      )}

      <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4" aria-busy={searching}>
        {preset && (
          <div className="flex items-center gap-3">
            <BookThumb book={{ ...preset, ...PLATE }} className="w-12" sizes="48px" />
            <div className="min-w-0">
              <p className="line-clamp-2 font-semibold">{preset.title}</p>
              <p className="line-clamp-1 text-xs text-muted-foreground">{preset.author}</p>
            </div>
          </div>
        )}
        {!preset && items?.length === 0 && (
          <p className="py-8 text-center text-muted-foreground">찾은 책이 없습니다. 다른 말로 찾아보세요</p>
        )}
        {!preset && items && items.length > 0 && (
          <ul aria-label="검색 결과">
            {items.map((item) => {
              const selected = picked?.isbn13 === item.isbn13;
              return (
                <li key={item.isbn13}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setPicked(item);
                      // 꽂기 버튼이 보이게 자판을 내린다
                      queryRef.current?.blur();
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg p-2 text-left -outline-offset-2 hover:bg-accent",
                      selected && "bg-accent",
                    )}
                  >
                    <BookThumb
                      book={{ ...item, ...PLATE, coverUrl: item.coverUrl || null }}
                      className="w-10"
                      sizes="40px"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-semibold">{item.title}</span>
                      <span className="line-clamp-1 text-xs text-muted-foreground">
                        {[item.author, item.publisher, item.publishedOn.slice(0, 4)]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </span>
                    {selected && <Check className="size-5 shrink-0 text-gold" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {message && (
        <p role="alert" className="text-destructive">
          {message}
        </p>
      )}

      {picked && (
        <div className="flex border-t pt-4">
          <Button className="ml-auto h-10 px-5" onClick={add} disabled={adding}>
            {adding && <LoaderCircle className="animate-spin" aria-hidden />}
            {year}년에 꽂기
          </Button>
        </div>
      )}
      <SourceNote demo={demo} />
    </>
  );
}
