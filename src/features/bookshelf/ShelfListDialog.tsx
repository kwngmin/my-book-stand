"use client";

import {
  Activity,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { SourceNote } from "@/components/SourceNote";
import { Toast } from "@/components/Toast";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import styles from "./bookshelf.module.css";
import { release, startSheetDrag } from "./sheet-drag";
import { ShelfList } from "./ShelfList";

interface ShelfListDialogProps extends Omit<ComponentProps<typeof ShelfList>, "scrollRef"> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 닫으면 초점이 돌아갈 버튼 */
  opener: RefObject<HTMLElement | null>;
  demo: boolean;
  toast: string;
  /** 이 창 위에 뜨는 창. 안에 두어야 Esc 와 바깥 누르기가 위의 창에만 듣는다 */
  children?: ReactNode;
}

/** 앱바와 시트 사이(px). 낮은 화면에서는 목록에 자리를 더 준다 */
const GAP = { normal: 16, low: 4 };

/** 앱바가 가려지지 않게, 시트의 윗변을 앱바의 아랫변에 맞춘다 */
function keepBelowAppBar(sheet: HTMLElement) {
  const header = document.querySelector("header");
  const fit = () => {
    const bottom = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
    const gap = window.innerHeight <= 480 ? GAP.low : GAP.normal;
    sheet.style.setProperty("--sheet-top", `${bottom + gap}px`);
  };
  fit();
  window.addEventListener("resize", fit);
  return () => window.removeEventListener("resize", fit);
}

/**
 * 한 연도의 목록을 커버플로우 위에 띄운다. 데스크톱에서는 가운데의 창, 휴대폰에서는 바텀시트다.
 * 목록은 닫혀 있는 동안 한가할 때 미리 그려 둔다. 여는 순간 100권을 한꺼번에 그리면 화면이 멈칫한다.
 */
export function ShelfListDialog(props: ShelfListDialogProps) {
  const { open, onOpenChange, opener, demo, toast, children, ...list } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  /** 닫히는 움직임이 끝날 때까지는 목록을 그대로 보여 준다 */
  const [shown, setShown] = useState(open);
  if (open && !shown) setShown(true);

  const attach = useCallback((sheet: HTMLDivElement | null) => {
    sheetRef.current = sheet;
    return sheet ? keepBelowAppBar(sheet) : undefined;
  }, []);

  // 끌어내려 닫은 자리가 남아 있으면 지운다. 닫히는 중에 다시 열어도 그 자리에서 올라온다
  useLayoutEffect(() => {
    if (open && sheetRef.current) release(sheetRef.current);
  }, [open]);

  const grab = (event: PointerEvent<HTMLElement>) => {
    const sheet = sheetRef.current;
    const handle = sheet?.querySelector("[data-sheet-handle]");
    // 손잡이가 보이지 않으면 데스크톱의 창이다
    if (!sheet || !handle?.getClientRects().length || !event.isPrimary || event.button !== 0) return;
    startSheetDrag(sheet, event.currentTarget, event.nativeEvent, () => onOpenChange(false));
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(opened) => {
        if (opened) return;
        setShown(false);
        if (sheetRef.current) release(sheetRef.current);
      }}
    >
      <DialogContent
        ref={attach}
        keepMounted
        // 첫 줄의 버튼에 초점이 가면 보던 책까지 내려 둔 목록이 맨 위로 되돌아간다
        initialFocus={scrollRef}
        finalFocus={opener}
        overlayClassName="phone:bg-black/32 phone:duration-200"
        className={cn(
          "flex h-[min(800px,calc(100dvh-4rem))] flex-col gap-3 px-0 sm:max-w-2xl phone:translate-y-0",
          styles.sheet,
        )}
      >
        <div className={styles.sheetHead} onPointerDown={grab}>
          <button
            type="button"
            data-sheet-handle
            aria-label="목록 닫기"
            className={styles.sheetHandle}
            onClick={() => onOpenChange(false)}
          />
          <DialogTitle className="px-4 text-lg font-bold">{list.shelf.year}년</DialogTitle>
        </div>
        <Activity mode={shown ? "visible" : "hidden"}>
          <ShelfList {...list} scrollRef={scrollRef} />
        </Activity>
        <SourceNote demo={demo} className="px-4" />
        <Toast text={toast} className="bottom-14" />
      </DialogContent>
      {children}
    </Dialog>
  );
}
