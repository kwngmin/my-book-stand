"use client";

import { useImperativeHandle, useLayoutEffect, useRef, type ComponentProps } from "react";
import { floatBar } from "./float-bar";

/**
 * 다른 화면에 다녀와도 보던 자리를 지키는 스크롤 상자. 떠난 화면은 가려진 채 남지만(Activity), 화면이 셋 이상 쌓이면
 * Next 가 차례를 바꾸느라 DOM 을 옮겨 브라우저가 스크롤을 버린다. 떠날 때의 자리를 기억했다가 다시 보일 때 돌려놓는다.
 * underBar 면 위쪽 줄이 그 위에 떠 있다
 */
export function KeptScroll({
  underBar = false,
  ref: outer,
  ...props
}: ComponentProps<"div"> & { underBar?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useImperativeHandle(outer, () => ref.current!, []);
  const top = useRef(0);
  useLayoutEffect(() => {
    const box = ref.current!;
    if (box.scrollTop !== top.current) box.scrollTop = top.current;
    const note = () => (top.current = box.scrollTop);
    box.addEventListener("scroll", note, { passive: true });
    const release = underBar ? floatBar(box) : undefined;
    return () => {
      box.removeEventListener("scroll", note);
      release?.();
    };
  }, [underBar]);
  return <div ref={ref} {...props} />;
}
