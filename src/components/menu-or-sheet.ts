"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef, useState, type SyntheticEvent } from "react";
import { usePhone } from "./phone-dialog";

type MenuEvent = SyntheticEvent & { preventBaseUIHandler: () => void };
const skipMenu = (event: MenuEvent) => event.preventBaseUIHandler();

/**
 * 한 버튼이 데스크톱에서는 메뉴를, 휴대폰에서는 바텀시트를 연다. 버튼을 바꿔 끼우면 초점을 잃으므로 같은 버튼을 쓴다.
 * trigger 는 DropdownMenuTrigger(PopoverTrigger)에, menu 는 DropdownMenu(Popover)에 넘긴다.
 */
export function useMenuOrSheet({
  onOpenSheet,
  hold = false,
}: {
  onOpenSheet?: () => void;
  /** 하던 일이 있다. 메뉴와 시트가 서로 바뀌어도 연 채로 둔다 */
  hold?: boolean;
} = {}) {
  const phone = usePhone();
  const [open, setOpen] = useState(false);

  // 휴대폰을 펴거나 돌려 메뉴와 시트가 바뀌면 열려 있던 것을 닫는다
  const [wasPhone, setWasPhone] = useState(phone);
  if (phone !== wasPhone) {
    setWasPhone(phone);
    if (!hold) setOpen(false);
  }
  // 앱바의 버튼은 화면을 옮겨도 남는다. 연 채로 다른 화면으로 가면 닫는다
  const pathname = usePathname();
  const [wasAt, setWasAt] = useState(pathname);
  if (pathname !== wasAt) {
    setWasAt(pathname);
    setOpen(false);
  }
  // 연 채로 뒤로 가면 이 화면은 가려진 채 남는다. 다시 왔을 때 열려 있지 않게 한다. 열려 있거나 닫히던 메뉴는 다시 보인
  // 뒤에야 마저 닫히며 한순간 나타나 초점을 가져가므로, 떠날 때 바로 치운다(시트는 useSheet 가 한다).
  // key 로 새로 만들면 안 된다. 가려진 화면에서는 옛 버튼이 지워지지 않고 둘이 된다
  const actionsRef = useRef<{ unmount: () => void; close: () => void } | null>(null);
  useLayoutEffect(
    () => () => {
      setOpen(false);
      actionsRef.current?.unmount();
    },
    [],
  );

  // 메뉴와 시트가 바뀌면 버튼이 사라지기도 한다(앱바의 언어). 닫히던 메뉴가 엉뚱한 자리로 튀지 않게 바로 치운다
  useLayoutEffect(() => {
    if (phone && !hold) actionsRef.current?.unmount();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 바뀐 순간에만 한다
  }, [phone]);

  const trigger = {
    // 스크립트가 붙기 전에 누른 것은 붙은 뒤에 연다. 메뉴인지 시트인지는 그때의 phone 이 정한다
    onEarlyPress: () => setOpen(true),
    ...(phone && {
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
    }),
  };
  const menu = { actionsRef, open: open && !phone, onOpenChange: (next: boolean) => !phone && setOpen(next) };
  return { phone, open, setOpen, trigger, menu };
}
