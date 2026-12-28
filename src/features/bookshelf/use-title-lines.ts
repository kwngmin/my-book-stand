"use client";

import { useEffect, useState } from "react";
import { titleFont } from "@/lib/fonts";

let canvas: CanvasRenderingContext2D | null = null;
/** 제 글꼴로 이미 잰 폭. 글꼴과 제목으로 찾는다 */
const widths = new Map<string, number>();

/** 제목을 한 줄로 썼을 때의 폭(px)을 재는 함수. 화면에 지금 보이는 글꼴로 재고, 글꼴을 새로 받지 않는다 */
function ruler(size: number, weight: number) {
  canvas ??= document.createElement("canvas").getContext("2d");
  const context = canvas;
  if (!context) return () => 0;
  const root = getComputedStyle(document.documentElement);
  const [title, sans] = [root.getPropertyValue("--font-title"), root.getPropertyValue("--font-sans")];
  const font = `${weight} ${size}px `;
  const own = '"MBS Title"';
  return (text: string) => {
    const known = widths.get(font + text);
    if (known !== undefined) return known;
    const families = titleFont(text) ? title : sans;
    const ready = !families.includes(own) || document.fonts.check(font + own, text);
    context.font = font + (ready ? families : families.replace(/"MBS Title",\s*/, ""));
    const { width } = context.measureText(text);
    if (ready) widths.set(font + text, width);
    return width;
  };
}

/** 제목마다 한 줄인지 두 줄인지. 한글은 어디서나 줄이 바뀌므로 폭만 보면 안다 */
export function countTitleLines(titles: readonly string[], size: number, width: number, weight = 700) {
  let widthOf: ((text: string) => number) | null = null;
  return titles.map((title) => {
    // 글자 하나는 글자 크기보다 넓지 않다. 짧은 제목은 재지 않는다
    if (title.length * size <= width) return 1;
    widthOf ??= ruler(size, weight);
    return widthOf(title) <= width - 1 ? 1 : 2;
  });
}

/** 책장에 꽂힌 모든 책의 제목 줄 수. 움직이기 전에 미리 재어 둔다. width 가 0 이면 재지 않는다 */
export function useTitleLines(titles: readonly string[], size: number, width: number) {
  const key = [size, width, ...titles].join("\n");
  const [known, setKnown] = useState(() => ({ key, lines: countTitleLines(titles, size, width) }));
  let { lines } = known;
  if (known.key !== key) {
    lines = countTitleLines(titles, size, width);
    setKnown({ key, lines });
  }

  // 제목 글꼴이 오면 폭이 조금 달라진다
  useEffect(() => {
    const again = () => {
      const next = countTitleLines(titles, size, width);
      if (next.join() !== lines.join()) setKnown({ key, lines: next });
    };
    document.fonts.addEventListener("loadingdone", again);
    return () => document.fonts.removeEventListener("loadingdone", again);
  }, [key, titles, size, width, lines]);

  return lines;
}
