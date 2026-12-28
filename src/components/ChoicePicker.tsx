"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { sheetClass, SheetHead, useSheet } from "./BottomSheet";
import { CheckIcon } from "./icons";
import { useMenuOrSheet } from "./menu-or-sheet";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

interface ChoicePickerProps<V extends string> {
  value: V;
  options: readonly { value: V; label: string; /** 이름을 적은 언어 */ lang?: string }[];
  onPick: (value: V) => void;
  /**
   * 열기 시작하면 true, 다 닫히면 false. 고른 것은 다 닫힌 뒤에 화면에 옮긴다.
   * 시트가 내려가는 동안 화면을 다시 그리면 프레임이 밀린다
   */
  onMoving: (moving: boolean) => void;
  /** 버튼의 이름, 시트의 제목, 손잡이의 이름 */
  names: { button: string; title: string; close: string };
  className?: string;
  /** 버튼의 아이콘 */
  children: ReactNode;
}

/** 아이콘 버튼을 눌러 몇 가지 중 하나를 고른다. 휴대폰에서는 바텀시트, 그 밖에서는 메뉴가 뜬다 */
export function ChoicePicker<V extends string>(props: ChoicePickerProps<V>) {
  const { value: chosen, options, onPick, onMoving, names, className, children } = props;
  const { phone, open, setOpen, trigger, menu } = useMenuOrSheet();
  const close = () => setOpen(false);
  const { visit, attach, grab } = useSheet(open && phone, close);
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
  useEffect(() => onMoving(moving), [moving, onMoving]);

  return (
    <>
      <DropdownMenu {...menu} onOpenChangeComplete={onOpenChangeComplete}>
        <DropdownMenuTrigger
          ref={buttonRef}
          {...trigger}
          aria-label={names.button}
          title={names.button}
          className={cn("touch-manipulation select-none", className)}
        >
          {children}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={4} className="w-44">
          <DropdownMenuRadioGroup value={chosen} onValueChange={onPick}>
            {options.map(({ value, label, lang }) => (
              <DropdownMenuRadioItem
                key={value}
                value={value}
                lang={lang}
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
        <Dialog key={visit} open={open} onOpenChange={setOpen} onOpenChangeComplete={onOpenChangeComplete}>
          <DialogContent
            ref={attach}
            initialFocus={selectedRef}
            finalFocus={buttonRef}
            overlayClassName={sheetClass.overlay}
            className={cn("flex flex-col gap-0 px-0", sheetClass.fit)}
          >
            <SheetHead closeLabel={names.close} onClose={close} onGrab={grab}>
              <DialogTitle className="px-[20px] pb-3 text-lg font-bold">{names.title}</DialogTitle>
            </SheetHead>
            <ul className="min-h-0 overflow-y-auto overscroll-contain in-data-closed:pointer-events-none">
              {options.map(({ value, label, lang }) => {
                const current = value === chosen;
                return (
                  <li key={value}>
                    <button
                      ref={current ? selectedRef : undefined}
                      type="button"
                      lang={lang}
                      aria-current={current || undefined}
                      onClick={() => {
                        close();
                        onPick(value);
                      }}
                      className={cn(
                        "flex h-12 w-full touch-manipulation items-center gap-[12px] px-[20px] text-base whitespace-nowrap -outline-offset-2 active:bg-accent",
                        current && "bg-secondary-container font-semibold text-secondary-container-foreground",
                      )}
                    >
                      {label}
                      {current && <CheckIcon className="ml-auto shrink-0 text-gold light:text-primary" />}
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
