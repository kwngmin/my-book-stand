"use client";

import {
  Activity,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { SourceNote } from "@/components/SourceNote";
import { Toast } from "@/components/Toast";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";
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
        // 첫 줄의 버튼에 초점이 가면 보던 책까지 내려 둔 목록이 맨 위로 되돌아간다
        initialFocus={scrollRef}
        finalFocus={opener}
        overlayClassName={sheetClass.overlay}
        className={cn(
          "flex h-[min(800px,calc(100dvh-4rem))] flex-col gap-3 px-0 sm:max-w-2xl",
          sheetClass.full,
        )}
      >
        <SheetHead closeLabel={t("list.close")} onClose={() => onOpenChange(false)} onGrab={grab}>
          <DialogTitle className="px-4 text-lg font-bold">
            {t("year.value", { year: list.shelf.year })}
          </DialogTitle>
        </SheetHead>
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
