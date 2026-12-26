"use client";

import { useEffect, useState } from "react";
import { titleFont } from "@/lib/fonts";

let canvas: CanvasRenderingContext2D | null = null;

/** 제목을 한 줄로 썼을 때의 폭(px). 화면에 지금 보이는 글꼴로 재고, 글꼴을 새로 받지 않는다 */
function widthOf(title: string, size: number) {
  canvas ??= document.createElement("canvas").getContext("2d");
  if (!canvas) return 0;
  const root = getComputedStyle(document.documentElement);
  const families = root.getPropertyValue(titleFont(title) ? "--font-title" : "--font-sans");
  const font = `700 ${size}px `;
  const own = '"MBS Title"';
  const ready = !families.includes(own) || document.fonts.check(font + own, title);
  canvas.font = font + (ready ? families : families.replace(/"MBS Title",\s*/, ""));
  return canvas.measureText(title).width;
}

/** 제목마다 한 줄인지 두 줄인지. 한글은 어디서나 줄이 바뀌므로 폭만 보면 안다 */
const count = (titles: readonly string[], size: number, width: number) =>
  titles.map((title) =>
    // 글자 하나는 글자 크기보다 넓지 않다. 짧은 제목은 재지 않는다
    title.length * size <= width || widthOf(title, size) <= width - 1 ? 1 : 2,
  );

/** 책장에 꽂힌 모든 책의 제목 줄 수. 움직이기 전에 미리 재어 둔다. width 가 0 이면 재지 않는다 */
export function useTitleLines(titles: readonly string[], size: number, width: number) {
  const key = [size, width, ...titles].join("\n");
  const [known, setKnown] = useState(() => ({ key, lines: count(titles, size, width) }));
  let { lines } = known;
  if (known.key !== key) {
    lines = count(titles, size, width);
    setKnown({ key, lines });
  }

  // 제목 글꼴이 오면 폭이 조금 달라진다
  useEffect(() => {
    const again = () => {
      const next = count(titles, size, width);
      if (next.join() !== lines.join()) setKnown({ key, lines: next });
    };
    document.fonts.addEventListener("loadingdone", again);
    return () => document.fonts.removeEventListener("loadingdone", again);
  }, [key, titles, size, width, lines]);

  return lines;
}
