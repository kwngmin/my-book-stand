"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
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

interface Choice<V extends string> {
  value: V;
  options: readonly { value: V; label: string; /** 이름을 적은 언어 */ lang?: string }[];
  onPick: (value: V) => void;
}

interface ChoicePickerProps<V extends string> extends Choice<V> {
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
  const buttonRef = useRef<HTMLButtonElement>(null);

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
        <ChoiceDialog
          value={chosen}
          options={options}
          onPick={onPick}
          open={open}
          onClose={close}
          onOpenChangeComplete={onOpenChangeComplete}
          names={names}
          finalFocus={buttonRef}
        />
      )}
    </>
  );
}

interface ChoiceDialogProps<V extends string> extends Choice<V> {
  open: boolean;
  onClose: () => void;
  onOpenChangeComplete: (opened: boolean) => void;
  names: { title: string; close: string };
  /** 닫으면 초점을 받을 곳 */
  finalFocus: RefObject<HTMLElement | null>;
}

/** 몇 가지 중 하나를 고르는 창. 휴대폰에서는 바텀시트다. 고르면 바로 닫힌다 */
export function ChoiceDialog<V extends string>(props: ChoiceDialogProps<V>) {
  const { value: chosen, options, onPick, open, onClose, onOpenChangeComplete, names, finalFocus } = props;
  const { visit, attach, grab } = useSheet(open, onClose);
  const selectedRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog
      key={visit}
      open={open}
      onOpenChange={(next) => !next && onClose()}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <DialogContent
        ref={attach}
        initialFocus={selectedRef}
        finalFocus={finalFocus}
        overlayClassName={sheetClass.overlay}
        className={cn("flex max-h-[calc(100dvh-2rem)] flex-col gap-2 px-0 phone:gap-0", sheetClass.fit)}
      >
        <SheetHead closeLabel={names.close} onClose={onClose} onGrab={grab}>
          <DialogTitle className="pr-12 pl-4 leading-6 phone:px-[20px] phone:pb-3 phone:text-lg phone:leading-7 phone:font-bold">
            {names.title}
          </DialogTitle>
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
                    onClose();
                    onPick(value);
                  }}
                  className={cn(
                    "flex h-12 w-full touch-manipulation items-center gap-[12px] px-4 text-base whitespace-nowrap focus-inset active:bg-accent phone:px-[20px]",
                    current
                      ? "bg-secondary-container font-semibold text-secondary-container-foreground"
                      : "hover:bg-accent",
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
  );
}
