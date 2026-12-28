"use client";

import { useEffect } from "react";
import { applySavedMode, currentMode, swapAtOnce } from "./color-mode";

/** 기기의 설정이 바뀌면 색은 CSS 가 바로 따라간다. 여기서는 한 번에 바뀌게만 한다. 화면 전체에 하나만 둔다 */
export function ColorModeWatch() {
  useEffect(() => {
    const device = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => currentMode() === "system" && swapAtOnce();
    const restore = (event: PageTransitionEvent) => event.persisted && applySavedMode();
    device.addEventListener("change", follow);
    window.addEventListener("pageshow", restore);
    return () => {
      device.removeEventListener("change", follow);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  return null;
}
