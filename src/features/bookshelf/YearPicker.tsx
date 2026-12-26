"use client";

import { useRef } from "react";
import { sheetClass, SheetHead, useSheet } from "@/components/BottomSheet";
import { CheckIcon, NewerIcon, OlderIcon } from "@/components/icons";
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
import { cn } from "@/lib/utils";

interface YearPickerProps {
  /** 고를 수 있는 연도. 최근 연도부터 */
  years: readonly number[];
  selected: number;
  /** 연도마다 꽂은 권수. 없으면 0 */
  counts: Readonly<Record<number, number>>;
  /** 화면에 보이는 중인지. 가려지면 열어 둔 것을 닫는다 */
  visible: boolean;
  onSelect: (year: number) => void;
  /** 누르기 직전에 미리 받아 두게 한다 */
  onIntent: (year: number) => void;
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

/** 책장 위 왼쪽. 연도를 누르면 고르는 목록이 뜬다. 데스크톱에서는 아래(과거) · 위(최근)로 한 해씩도 옮긴다 */
export function YearPicker({ years, selected, counts, visible, onSelect, onIntent }: YearPickerProps) {
  const { phone, open, setOpen, trigger, menu } = useMenuOrSheet();
  if (open && !visible) setOpen(false);
  const close = () => setOpen(false);
  const { attach, grab } = useSheet(open && phone, close);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  const startInSheet = (item: HTMLButtonElement | null) => {
    selectedRef.current = item;
    centerSelected(item);
  };

  const steps = [
    { label: "이전 연도", Icon: OlderIcon, year: years.find((year) => year < selected) },
    { label: "다음 연도", Icon: NewerIcon, year: years.findLast((year) => year > selected) },
  ];
  const count = (year: number) =>
    counts[year] ? <span className="text-[13px] text-muted-foreground">{counts[year]}권</span> : null;

  return (
    <div role="group" aria-label="연도" className="flex h-full items-center">
      <DropdownMenu {...menu}>
        <DropdownMenuTrigger
          ref={buttonRef}
          {...trigger}
          aria-label={`${selected}년, 연도 고르기`}
          title="연도 고르기"
          // 왼쪽 끝을 앱바의 로고(16px)에 맞춘다. 보이는 높이는 40px, 누르는 자리는 touch-bar 가 48px 로 넓힌다
          className={cn(
            yearPill,
            "touch-bar ml-[12px] shrink-0 touch-manipulation select-none [--icon-button:40px] hover:bg-[color-mix(in_oklab,var(--accent),var(--foreground)_7%)] aria-expanded:bg-[color-mix(in_oklab,var(--accent),var(--foreground)_7%)]",
          )}
        >
          {selected}
          <YearPillArrow />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          data-year-list
          align="start"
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
                {year}년{count(year)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      {steps.map(({ label, Icon, year }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          title={label}
          // disabled 로 끄면 끝에 닿는 순간 키보드 초점이 사라진다
          aria-disabled={year === undefined}
          onClick={() => year !== undefined && onSelect(year)}
          onPointerEnter={() => year !== undefined && onIntent(year)}
          onFocus={() => year !== undefined && onIntent(year)}
          className="touch-bar grid size-(--icon-button) shrink-0 phone:hidden touch-manipulation place-items-center rounded-full text-muted-foreground select-none [&>svg]:size-[28px] not-aria-disabled:hover:bg-accent not-aria-disabled:hover:text-foreground aria-disabled:cursor-default aria-disabled:opacity-35"
        >
          <Icon />
        </button>
      ))}
      {phone && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            ref={attach}
            initialFocus={selectedRef}
            finalFocus={buttonRef}
            overlayClassName={sheetClass.overlay}
            className={cn("flex flex-col gap-0 px-0", sheetClass.fit)}
          >
            <SheetHead closeLabel="연도 닫기" onClose={close} onGrab={grab}>
              <DialogTitle className="px-[20px] pb-3 text-lg font-bold">연도</DialogTitle>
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
                      {year}년{count(year)}
                      {current && <CheckIcon className="ml-auto shrink-0 text-gold" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
