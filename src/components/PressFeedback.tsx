"use client";

import { useEffect } from "react";

/** 톡 치고 뗀 것도 눈에 보이게, 눌린 모습을 적어도 이만큼(ms) 남긴다 */
const SHOWN_MS = 120;

/**
 * 손가락을 댄 순간 버튼(state-layer · state-circle · data-press)에 눌린 모습을 낸다.
 * :active 만으로는 휴대폰에서 늦다. 브라우저가 스크롤인지 살피느라 조금 기다렸다가 켜고, 톡 치면 아예 스쳐 지나간다.
 * 스크롤이 시작되면(pointercancel) 곧바로 거둔다. 화면 전체에 하나만 둔다
 */
export function PressFeedback() {
  useEffect(() => {
    const press = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
      const button = event.target.closest(".state-layer, .state-circle, [data-press]");
      if (!button) return;
      const since = performance.now();
      const done = new AbortController();
      const release = (end: PointerEvent) => {
        if (end.pointerId !== event.pointerId) return;
        done.abort();
        const left = end.type === "pointerup" ? SHOWN_MS - (performance.now() - since) : 0;
        setTimeout(() => button.removeAttribute("data-pressed"), Math.max(0, left));
      };
      button.setAttribute("data-pressed", "");
      for (const type of ["pointerup", "pointercancel"] as const)
        window.addEventListener(type, release, { capture: true, signal: done.signal });
    };
    window.addEventListener("pointerdown", press, { capture: true, passive: true });
    return () => window.removeEventListener("pointerdown", press, true);
  }, []);
  return null;
}
