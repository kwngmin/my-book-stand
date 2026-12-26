"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ChoicePicker } from "@/components/ChoicePicker";
import { SortIcon } from "@/components/icons";
import { useT } from "@/i18n/client";
import { barButton } from "./bar-button";
import { LIBRARY_SORTS, librarySort, type LibrarySort } from "./library-sort";

interface SortPickerProps {
  /** 고른 정렬. 시트나 메뉴가 다 닫힌 뒤에 부른다 */
  onSettle: (sort: LibrarySort) => void;
}

/** 라이브러리의 정렬하기 */
export function SortPicker({ onSettle }: SortPickerProps) {
  const t = useT();
  const sort = useSyncExternalStore(librarySort.subscribe, librarySort.get, librarySort.initial);
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (!moving) onSettle(sort);
  }, [moving, sort, onSettle]);

  return (
    <ChoicePicker
      value={sort}
      options={LIBRARY_SORTS.map(({ value, label }) => ({ value, label: t(label) }))}
      onPick={(picked) => librarySort.set(picked)}
      onMoving={setMoving}
      names={{ button: t("sort.choose"), title: t("sort.title"), close: t("sort.close") }}
      className={barButton}
    >
      <SortIcon />
    </ChoicePicker>
  );
}
