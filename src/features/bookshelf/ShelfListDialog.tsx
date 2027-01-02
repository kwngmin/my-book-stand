"use client";

import {
  Activity,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { SourcePill } from "@/components/SourcePill";
import { Toast } from "@/components/Toast";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useBookTitle } from "@/features/books/use-book-title";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
import styles from "./bookshelf.module.css";
import { warmRowHeights } from "./row-drawing";
import { ShelfList } from "./ShelfList";

interface ShelfListDialogProps extends Omit<ComponentProps<typeof ShelfList>, "scrollRef"> {
  onOpenChange: (open: boolean) => void;
  /** 닫으면 초점이 돌아갈 버튼 */
  opener: RefObject<HTMLElement | null>;
  demo: boolean;
  toast: string;
  /** 이 창 위에 뜨는 창. 안에 두어야 Esc 와 바깥 누르기가 위의 창에만 듣는다 */
  children?: ReactNode;
}

/**
 * 한 연도의 목록을 커버플로우 위에 띄운다. 데스크톱에서는 가운데의 창, 휴대폰에서는 바텀시트다.
 * 목록은 닫혀 있는 동안 한가할 때 미리 그려 둔다. 여는 순간 100권을 한꺼번에 그리면 화면이 멈칫한다.
 */
export function ShelfListDialog(props: ShelfListDialogProps) {
  const { open, onOpenChange, opener, demo, toast, children, ...list } = props;
  const t = useT();
  const scrollRef = useRef<HTMLDivElement>(null);
  /** 닫히는 움직임이 끝날 때까지는 목록을 그대로 보여 준다 */
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);
  // 연 채로 떠나면 다 닫혔다는 소식이 오지 않는다
  useLayoutEffect(() => () => setShown(false), []);

  const { titleOf } = useBookTitle();
  const titles = list.shelf.books.map(titleOf).join("\n");
  useEffect(() => (open ? undefined : warmRowHeights(titles.split("\n"))), [open, titles]);

  // 닫히기 시작할 때 초점을 놓는다. 목록 안에 둔 채로 닫히면 Base UI 가 초점을 돌려주면서 모든 줄의 버튼(900개)을
  // 하나씩 고치느라, 닫힌 순간과 다음에 여는 순간이 멈칫한다. 초점은 다 닫힌 뒤 여는 버튼으로 간다
  useLayoutEffect(() => {
    if (open) return;
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && scrollRef.current?.contains(focused)) focused.blur();
  }, [open]);

  const { visit, attach, grab, reset } = useSheet(open, () => onOpenChange(false));

  return (
    <Dialog
      key={visit}
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(opened) => {
        if (opened) return;
        setShown(false);
        reset();
      }}
    >
      <DialogContent
        ref={attach}
        keepMounted
        // 첫 줄의 버튼이 아니라 목록에 초점을 둔다. 자판으로 바로 스크롤할 수 있다
        initialFocus={scrollRef}
        finalFocus={opener}
        overlayClassName={sheetClass.overlay}
        className={cn(
          "flex h-[min(800px,calc(100dvh-4rem))] flex-col gap-3 px-0 pb-0 sm:max-w-2xl",
          sheetClass.full,
          // 목록이 창의 아래 끝까지 간다. 비켜날 자리는 목록이 안에 둔다
          "phone:pb-0!",
          styles.listWindow,
        )}
      >
        <SheetHead
          closeLabel={t("list.close")}
          onClose={() => onOpenChange(false)}
          onGrab={grab}
          // 제목 아래의 12px 로는 목록이 비쳐 지나가지만, 손가락은 여기서도 시트를 잡는다
          className="phone:relative phone:z-1 phone:-mb-3 phone:pb-3"
        >
          <DialogTitle className="px-4 text-lg font-bold [&:lang(ko)]:break-keep">
            {t("list.title", { year: list.shelf.year })}
          </DialogTitle>
        </SheetHead>
        <Activity mode={shown ? "visible" : "hidden"}>
          <ShelfList {...list} open={open} scrollRef={scrollRef} />
        </Activity>
        <div className={styles.listSource}>
          <SourcePill demo={demo} />
        </div>
        <Toast text={toast} className="bottom-[calc(var(--list-end)+8px)]" />
      </DialogContent>
      {children}
    </Dialog>
  );
}
