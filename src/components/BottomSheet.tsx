"use client";

import { useCallback, useLayoutEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./bottom-sheet.module.css";
import { release, startSheetDrag } from "./sheet-drag";

/** 앱바와 시트 사이(px). 낮은 화면에서는 내용에 자리를 더 준다 */
const GAP = { normal: 16, low: 4 };

/** 앱바가 가려지지 않게, 시트가 올라올 수 있는 끝을 앱바의 아랫변에 맞춘다 */
function keepBelowAppBar(sheet: HTMLElement) {
  const fit = () => {
    // 떠나온 화면의 앱바가 가려진 채 남아 있을 수 있다
    const header = [...document.querySelectorAll("header")].find((el) => el.getClientRects().length > 0);
    const bottom = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
    const gap = window.innerHeight <= 480 ? GAP.low : GAP.normal;
    sheet.style.setProperty("--sheet-top", `${bottom + gap}px`);
  };
  fit();
  window.addEventListener("resize", fit);
  return () => window.removeEventListener("resize", fit);
}

/** 휴대폰에서 창(DialogContent)을 바텀시트로 바꾸는 className. 휴대폰이 아니면 아무것도 바꾸지 않는다 */
export const sheetClass = {
  /** 앱바 아래를 다 채운다 */
  full: cn(styles.sheet, "phone:translate-y-0"),
  /** 내용만큼만 올라온다 */
  fit: cn(styles.sheet, styles.fit, "phone:translate-y-0"),
  overlay: cn(styles.overlay, "phone:bg-black/32"),
};

/** 바텀시트를 끌어내려 닫게 한다 */
export function useSheet(open: boolean, close: () => void) {
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const attach = useCallback((sheet: HTMLDivElement | null) => {
    sheetRef.current = sheet;
    return sheet ? keepBelowAppBar(sheet) : undefined;
  }, []);

  /** 끌어내려 닫은 자리를 지운다. 다 닫힌 뒤에 부른다 */
  const reset = () => {
    if (sheetRef.current) release(sheetRef.current);
  };

  // 닫히는 중에 다시 열어도 그 자리에서 올라온다
  useLayoutEffect(() => {
    if (open && sheetRef.current) release(sheetRef.current);
  }, [open]);

  const grab = (event: PointerEvent<HTMLElement>) => {
    const sheet = sheetRef.current;
    const handle = sheet?.querySelector("[data-sheet-handle]");
    // 손잡이가 보이지 않으면 데스크톱의 창이다
    if (!sheet || !handle?.getClientRects().length || !event.isPrimary || event.button !== 0) return;
    startSheetDrag(sheet, event.currentTarget, event.nativeEvent, close);
  };

  return { attach, grab, reset };
}

interface SheetHeadProps {
  /** 손잡이의 이름 */
  closeLabel: string;
  onClose: () => void;
  onGrab: (event: PointerEvent<HTMLElement>) => void;
  /** 손잡이 아래의 제목 */
  children: ReactNode;
}

/** 바텀시트의 손잡이와 제목. 어느 쪽을 잡아도 끌린다 */
export function SheetHead({ closeLabel, onClose, onGrab, children }: SheetHeadProps) {
  return (
    <div className={styles.head} onPointerDown={onGrab}>
      <button
        type="button"
        data-sheet-handle
        aria-label={closeLabel}
        className={styles.handle}
        onClick={onClose}
      />
      {children}
    </div>
  );
}
