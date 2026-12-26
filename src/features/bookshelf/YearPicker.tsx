"use client";

import { NewerIcon, OlderIcon } from "@/components/icons";
import { YearSelect } from "@/components/YearSelect";
import { useT } from "@/i18n/client";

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

/** 책장 위 왼쪽. 연도를 누르면 고르는 목록이 뜬다. 데스크톱에서는 아래(과거) · 위(최근)로 한 해씩도 옮긴다 */
export function YearPicker({ years, selected, counts, visible, onSelect, onIntent }: YearPickerProps) {
  const t = useT();
  const steps = [
    { label: t("year.older"), Icon: OlderIcon, year: years.find((year) => year < selected) },
    { label: t("year.newer"), Icon: NewerIcon, year: years.findLast((year) => year > selected) },
  ];

  return (
    <div role="group" aria-label={t("year.title")} className="flex h-full items-center">
      <YearSelect {...{ years, selected, counts, visible, onSelect }} />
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
    </div>
  );
}
