"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { CheckIcon, SortIcon } from "@/components/icons";
import { useMenuOrSheet } from "@/components/menu-or-sheet";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { barButton } from "./bar-button";
import { LIBRARY_SORTS, librarySort, type LibrarySort } from "./library-sort";

interface SortPickerProps {
  /** 고른 정렬. 시트나 메뉴가 다 닫힌 뒤에 부른다. 내려가는 동안 목록을 다시 그리면 프레임이 밀린다 */
  onSettle: (sort: LibrarySort) => void;
}

/** 라이브러리의 정렬하기. 휴대폰에서는 바텀시트, 그 밖에서는 메뉴가 뜬다 */
export function SortPicker({ onSettle }: SortPickerProps) {
  const sort = useSyncExternalStore(librarySort.subscribe, librarySort.get, librarySort.initial);
  const { phone, open, setOpen, trigger, menu } = useMenuOrSheet();
  const close = () => setOpen(false);
  const { attach, grab } = useSheet(open && phone, close);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  /** 열기 시작해서 다 닫힐 때까지 */
  const [moving, setMoving] = useState(false);
  if (open && !moving) setMoving(true);
  const onOpenChangeComplete = (opened: boolean) => !opened && setMoving(false);
  // 닫히던 중에 메뉴와 시트가 바뀌거나 화면을 떠나면 다 닫혔다는 소식이 오지 않는다
  const [wasPhone, setWasPhone] = useState(phone);
  if (phone !== wasPhone) {
    setWasPhone(phone);
    setMoving(false);
  }
  useLayoutEffect(() => () => setMoving(false), []);

  useEffect(() => {
    if (!moving) onSettle(sort);
  }, [moving, sort, onSettle]);

  return (
    <>
      <DropdownMenu {...menu} onOpenChangeComplete={onOpenChangeComplete}>
        <DropdownMenuTrigger
          ref={buttonRef}
          {...trigger}
          aria-label="정렬하기"
          title="정렬하기"
          className={cn(barButton, "touch-manipulation select-none")}
        >
          <SortIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={4} className="w-44">
          <DropdownMenuRadioGroup value={sort} onValueChange={librarySort.set}>
            {LIBRARY_SORTS.map(({ value, label }) => (
              <DropdownMenuRadioItem
                key={value}
                value={value}
                closeOnClick
                className="h-11 px-3 pr-9 text-base data-checked:font-semibold"
              >
                {label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {phone && (
        <Dialog open={open} onOpenChange={setOpen} onOpenChangeComplete={onOpenChangeComplete}>
          <DialogContent
            ref={attach}
            initialFocus={selectedRef}
            finalFocus={buttonRef}
            overlayClassName={sheetClass.overlay}
            className={cn("flex flex-col gap-0 px-0", sheetClass.fit)}
          >
            <SheetHead closeLabel="정렬 닫기" onClose={close} onGrab={grab}>
              <DialogTitle className="px-[20px] pb-3 text-lg font-bold">정렬</DialogTitle>
            </SheetHead>
            <ul className="min-h-0 overflow-y-auto overscroll-contain in-data-closed:pointer-events-none">
              {LIBRARY_SORTS.map(({ value, label }) => {
                const current = value === sort;
                return (
                  <li key={value}>
                    <button
                      ref={current ? selectedRef : undefined}
                      type="button"
                      aria-current={current || undefined}
                      onClick={() => {
                        close();
                        librarySort.set(value);
                      }}
                      className={cn(
                        "flex h-12 w-full touch-manipulation items-center gap-[12px] px-[20px] text-base whitespace-nowrap -outline-offset-2 active:bg-accent",
                        current && "bg-accent font-semibold",
                      )}
                    >
                      {label}
                      {current && <CheckIcon className="ml-auto shrink-0 text-gold" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
