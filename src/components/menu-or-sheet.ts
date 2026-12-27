"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useState, type SyntheticEvent } from "react";
import { usePhone } from "./phone-dialog";

type MenuEvent = SyntheticEvent & { preventBaseUIHandler: () => void };
const skipMenu = (event: MenuEvent) => event.preventBaseUIHandler();

/**
 * 한 버튼이 데스크톱에서는 메뉴를, 휴대폰에서는 바텀시트를 연다. 버튼을 바꿔 끼우면 초점을 잃으므로 같은 버튼을 쓴다.
 * trigger 는 DropdownMenuTrigger 에, menu 는 DropdownMenu 에 넘긴다.
 */
export function useMenuOrSheet(onOpenSheet?: () => void) {
  const phone = usePhone();
  const [open, setOpen] = useState(false);

  // 휴대폰을 펴거나 돌려 메뉴와 시트가 바뀌면 열려 있던 것을 닫는다
  const [wasPhone, setWasPhone] = useState(phone);
  if (phone !== wasPhone) {
    setWasPhone(phone);
    setOpen(false);
  }
  // 앱바의 버튼은 화면을 옮겨도 남는다. 연 채로 다른 화면으로 가면 닫는다
  const pathname = usePathname();
  const [wasAt, setWasAt] = useState(pathname);
  if (pathname !== wasAt) {
    setWasAt(pathname);
    setOpen(false);
  }
  // 연 채로 뒤로 가면 이 화면은 가려진 채 남는다. 다시 왔을 때 열려 있지 않게 한다
  useLayoutEffect(() => () => setOpen(false), []);

  const trigger = phone && {
    "aria-haspopup": "dialog" as const,
    "aria-expanded": open,
    onPointerDown: skipMenu,
    onMouseDown: skipMenu,
    onKeyDown: skipMenu,
    onKeyUp: skipMenu,
    onClick: (event: MenuEvent) => {
      skipMenu(event);
      onOpenSheet?.();
      setOpen(true);
    },
  };
  const menu = { open: open && !phone, onOpenChange: (next: boolean) => !phone && setOpen(next) };
  return { phone, open, setOpen, trigger, menu };
}
