"use client";

import { useLayoutEffect, useRef, type ComponentProps } from "react";
import { tuckBar } from "./tuck-bar";

/**
 * 다른 화면에 다녀와도 보던 자리를 지키는 스크롤 상자. 떠난 화면은 가려진 채 남지만(Activity), 화면이 셋 이상 쌓이면
 * Next 가 차례를 바꾸느라 DOM 을 옮겨 브라우저가 스크롤을 버린다. 떠날 때의 자리를 기억했다가 다시 보일 때 돌려놓는다.
 * tucks 면 스크롤에 따라 위쪽 줄이 숨는다
 */
export function KeptScroll({ tucks = false, ...props }: ComponentProps<"div"> & { tucks?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const top = useRef(0);
  useLayoutEffect(() => {
    const box = ref.current!;
    if (box.scrollTop !== top.current) box.scrollTop = top.current;
    const note = () => (top.current = box.scrollTop);
    box.addEventListener("scroll", note, { passive: true });
    const release = tucks ? tuckBar(box) : undefined;
    return () => {
      box.removeEventListener("scroll", note);
      release?.();
    };
  }, [tucks]);
  return <div ref={ref} data-tucks={tucks ? "" : undefined} {...props} />;
}
