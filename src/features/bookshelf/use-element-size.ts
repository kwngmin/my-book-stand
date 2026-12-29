"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

export interface ElementSize {
  width: number;
  height: number;
}

/** 책장이 서는 자리 */
export interface StageSize extends ElementSize {
  /** 내비게이션이 왼쪽의 레일인지 */
  railed?: boolean;
  /** 책장이 위쪽 줄(화면 이름 · 목록 열기)의 밑까지 올라가 있는지 */
  underHead?: boolean;
}

export interface PlacedSize extends ElementSize {
  /** 화면의 왼쪽 끝에서 떨어진 폭. 레일이 있으면 그 폭이다 */
  left: number;
  /** 놓인 틀의 위 끝에서 떨어진 높이 */
  top: number;
}

/** 요소의 안쪽 크기와 자리. 재기 전에는 null */
export function useElementSize(ref: RefObject<HTMLElement | null>): PlacedSize | null {
  const [size, setSize] = useState<PlacedSize | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height, offsetTop: top } = element;
      // 다른 탭으로 가 감춰지면 0 이 된다. 마지막 크기를 그대로 둔다
      if (width === 0 || height === 0) return;
      const { left } = element.getBoundingClientRect();
      setSize((prev) =>
        prev?.width === width && prev.height === height && prev.left === left && prev.top === top
          ? prev
          : { width, height, left, top },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
