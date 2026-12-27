import { expect, test } from "vitest";
import { formatCode, readCode } from "@/features/friends/code";
import { splitLinks } from "@/features/notices/links";

test("초대코드는 대문자 · 빈칸 · 하이픈을 고쳐 읽고, 책장 주소에서도 꺼낸다", () => {
  expect(formatCode("dem2nanum2")).toBe("dem2n-anum2");
  for (const input of [
    "dem2nanum2",
    " DEM2N-ANUM2\n",
    "dem2n anum2",
    "ＤＥＭ２Ｎ–anum2",
    "https://example.com/s/dem2nanum2",
    "https://example.com/s/dem2nanum2?year=2025&view=library",
    "내 책장이야 example.com/s/dem2nanum2 놀러 와",
  ])
    expect(readCode(input), input).toBe("dem2nanum2");
  for (const input of [
    "",
    "dem2n",
    "dem2nanum23",
    "dem2nanum0",
    "https://example.com/rank",
    "/s/dem2nanum2x",
  ])
    expect(readCode(input), input).toBeNull();
});

test("공지의 http(s) 주소만 링크가 되고, 붙은 조사와 문장 부호는 글로 남는다", () => {
  const links = (text: string) => splitLinks(text).flatMap(({ href }) => href ?? []);
  const text =
    "여기 https://a.com/b?c=1#d에서 보세요. (http://b.com/x), https://c.com/w_(1)! <b>javascript:alert(1)</b>";
  expect(links(text)).toEqual(["https://a.com/b?c=1#d", "http://b.com/x", "https://c.com/w_(1)"]);
  expect(
    splitLinks(text)
      .map((part) => part.text)
      .join(""),
  ).toBe(text);
  expect(links("https:// ftp://a.com www.a.com")).toEqual([]);
  expect(splitLinks("")).toEqual([]);
});
