"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { CheckIcon } from "@/components/icons";
import { useMenuOrSheet } from "@/components/menu-or-sheet";
import { yearPill, YearPillArrow } from "@/components/YearPill";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useBackToClose } from "@/features/bookshelf/use-back-to-close";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/utils";

interface YearSelectProps {
  /** 고를 수 있는 연도. 최근 연도부터 */
  years: readonly number[];
  selected: number;
  /** 연도마다 꽂은 권수. 없으면 적지 않는다 */
  counts?: Readonly<Record<number, number>>;
  /** 연도 옆에 적는 짧은 말. 없으면 적지 않는다 */
  notes?: Readonly<Record<number, string>>;
  /** 화면에 보이는 중인지. 가려지면 열어 둔 것을 닫는다 */
  visible?: boolean;
  disabled?: boolean;
  /** 다른 창 안에서 연다. 시트가 그 창 위에 뜨고, 뒤로 가기는 시트만 닫는다 */
  stacked?: boolean;
  /** 버튼의 생김새. 없으면 화면 맨 위의 제목 모양이다 */
  look?: { button: string; arrow: string; align: number };
  onSelect: (year: number) => void;
}

/** 여는 순간 고른 연도가 목록의 가운데에 보이게 한다. 화면에 그려지기 전에 불린다 */
function centerSelected(item: HTMLElement | null) {
  const list = item?.closest<HTMLElement>("[data-year-list]");
  if (!item || !list) return;
  const [row, box] = [item.getBoundingClientRect(), list.getBoundingClientRect()];
  // 메뉴는 조금 작게 그려진 채로 열리기 시작한다. 비율로 되돌려 잰다
  const scale = box.height / list.offsetHeight || 1;
  list.scrollTop += (row.top + row.height / 2 - box.top - box.height / 2) / scale;
}

/** 메뉴는 첫 항목이나 메뉴 자체에 초점을 두므로, 그 뒤에 고른 연도로 옮긴다. 방향키가 거기서 시작한다 */
function startInMenu(item: HTMLElement | null) {
  if (!item) return;
  centerSelected(item);
  const frame = requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      item.focus({ preventScroll: true });
      centerSelected(item);
    }),
  );
  return () => cancelAnimationFrame(frame);
}

/**
 * 화면 맨 위 왼쪽의 생김새. 글자의 왼쪽 끝을 앱바의 로고(16px)에 맞춘다. 배경은 그보다 15px 왼쪽, 화면 끝의 1px 안에서
 * 시작하므로 초점 테두리는 안쪽에 그린다. 높이는 같은 줄의 아이콘 버튼과 같고, 누르는 자리는 touch-bar 가 48px 이상으로 넓힌다
 */
const TITLE_LOOK = {
  button: cn(
    yearPill,
    "touch-bar -ml-[3px] h-(--icon-button) shrink-0 pr-[28px] pl-[14px] bar-title -outline-offset-2",
  ),
  arrow: "right-[5px] size-[24px]",
  align: 15,
};

/**
 * 연도 버튼. 누르면 고르는 목록이 메뉴로, 휴대폰에서는 바텀시트로 뜬다.
 * 책장과 어워드의 맨 위 왼쪽, 어워드의 책 창이 함께 쓴다
 */
export function YearSelect({
  years,
  selected,
  counts,
  notes,
  visible = true,
  disabled = false,
  stacked = false,
  look = TITLE_LOOK,
  onSelect,
}: YearSelectProps) {
  const t = useT();
  const { phone, open, setOpen, trigger, menu } = useMenuOrSheet();
  if (open && !visible) setOpen(false);
  const close = () => setOpen(false);
  const { visit, attach, grab } = useSheet(open && phone, close);
  /** 시트를 열기 시작해서 다 닫힐 때까지. 닫히던 중에 메뉴로 바뀌거나 화면을 떠나면 다 닫혔다는 소식이 오지 않는다 */
  const [mounted, setMounted] = useState(false);
  const sheetOpen = open && phone;
  if (sheetOpen && !mounted) setMounted(true);
  if (!phone && mounted) setMounted(false);
  useLayoutEffect(() => () => setMounted(false), []);
  useBackToClose(stacked && sheetOpen, mounted, () => {
    close();
    return true;
  });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  const startInSheet = (item: HTMLButtonElement | null) => {
    selectedRef.current = item;
    centerSelected(item);
  };

  const noteOf = (year: number) => {
    const note = notes?.[year] ?? (counts?.[year] ? t("year.books", { count: counts[year] }) : "");
    return note && <span className="text-[13px] font-normal text-muted-foreground">{note}</span>;
  };

  return (
    <>
      <DropdownMenu {...menu}>
        <DropdownMenuTrigger
          ref={buttonRef}
          {...trigger}
          aria-label={t("year.chooseFrom", { year: selected })}
          title={t("year.choose")}
          disabled={disabled}
          className={cn("touch-manipulation select-none", look.button)}
        >
          {t("year.value", { year: selected })}
          <YearPillArrow className={look.arrow} />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          data-year-list
          align="start"
          alignOffset={look.align} // 글자의 왼쪽 끝에 맞춘다
          sideOffset={4}
          className="max-h-[min(var(--available-height),22rem)] w-44 overscroll-contain"
        >
          <DropdownMenuRadioGroup value={selected} onValueChange={(year: number) => onSelect(year)}>
            {years.map((year) => (
              <DropdownMenuRadioItem
                key={year}
                ref={year === selected ? startInMenu : undefined}
                value={year}
                closeOnClick
                className="h-11 justify-between gap-3 px-3 pr-9 text-base tabular-nums data-checked:font-semibold"
              >
                {t("year.value", { year })}
                {noteOf(year)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {phone && (
        <Dialog
          key={visit}
          open={open}
          onOpenChange={setOpen}
          onOpenChangeComplete={(opened) => !opened && setMounted(false)}
        >
          <DialogContent
            ref={attach}
            stacked={stacked}
            initialFocus={selectedRef}
            finalFocus={buttonRef}
            overlayClassName={sheetClass.overlay}
            className={cn("flex flex-col gap-0 px-0", sheetClass.fit)}
          >
            <SheetHead closeLabel={t("year.close")} onClose={close} onGrab={grab}>
              <DialogTitle className="px-[20px] pb-3 text-lg font-bold">{t("year.title")}</DialogTitle>
            </SheetHead>
            {/* 목록은 제목 아래에서만 스크롤되고, 시트는 손잡이와 제목을 잡아야 끌린다 */}
            <ul
              data-year-list
              className="max-h-[min(60dvh,26rem)] min-h-0 overflow-y-auto overscroll-contain in-data-closed:pointer-events-none"
            >
              {years.map((year) => {
                const current = year === selected;
                return (
                  <li key={year}>
                    <button
                      ref={current ? startInSheet : undefined}
                      type="button"
                      aria-current={current || undefined}
                      onClick={() => {
                        close();
                        onSelect(year);
                      }}
                      className={cn(
                        "flex h-12 w-full touch-manipulation items-center gap-[12px] px-[20px] text-base whitespace-nowrap tabular-nums -outline-offset-2 active:bg-accent",
                        current && "bg-accent font-semibold",
                      )}
                    >
                      {t("year.value", { year })}
                      {noteOf(year)}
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
