import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TITLE_FONT_CSS, titleFont } from "@/lib/fonts";

const css = readFileSync(`public${TITLE_FONT_CSS}`, "utf8");
const ranges = [...css.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/gi)].map(([, from, to]) => [
  parseInt(from!, 16),
  parseInt(to ?? from!, 16),
]);
const drawn = (code: number) => ranges.some(([from, to]) => code >= from! && code <= to!);

describe("제목 글꼴", () => {
  it("쓰기로 한 글자는 모두 글꼴 조각에 있다", () => {
    const missing = [];
    for (let code = 0x20; code < 0xffff; code++) {
      if (code >= 0xd800 && code <= 0xdfff) continue;
      const letter = String.fromCharCode(code);
      if (titleFont(letter) && !drawn(code)) missing.push(code.toString(16));
    }
    expect(missing).toEqual([]);
  });

  it("없는 글자가 있으면 제목 전체를 본문 글꼴로 쓴다", () => {
    expect(titleFont("꽯 데미안 1984: The End! 《하나》")).toBe("font-title");
    for (const title of ["논어(論語)", "Les Misérables", "〈기생충〉 각본집", "😀 웃자"])
      expect(titleFont(title)).toBeUndefined();
  });
});
