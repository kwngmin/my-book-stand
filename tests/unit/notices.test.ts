import { expect, test } from "vitest";
import { splitLinks } from "@/features/notices/links";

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
