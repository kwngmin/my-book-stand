import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { searchBooks } from "@/features/books/book-info";
import { searchItems } from "@/features/books/yes24-client";

vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("@/lib/env", () => ({ yes24ApiKey: () => "test" }));

const ISBN = "9788966260959";
const book = (over: object = {}) => ({ itemId: 1, title: "책", isbn13: ISBN, adultYn: "N", ...over });
const found = (...items: object[]) => Response.json({ success: true, data: { items } });
/** 예스24는 결과가 없으면 404 와 이 코드를 보낸다 */
const nothing = (errorCode = "SEARCH_001") => Response.json({ success: false, errorCode }, { status: 404 });

const asked: string[] = [];
let answer: (path: string, category: string | null) => Response;

beforeEach(() => {
  asked.length = 0;
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    const path = url.pathname.split("/").at(-1)!;
    const category = url.searchParams.get("category");
    asked.push(category ?? path);
    return answer(path, category);
  });
});
afterEach(() => vi.unstubAllGlobals());

test("고른 쪽에만 한 번 묻고, 없어도 다른 쪽을 저절로 찾지 않는다", async () => {
  answer = (_, category) => (category === "FOREIGN" ? found(book({ title: "Dune" })) : nothing());
  expect(await searchBooks("Dune", "BOOK")).toEqual({ items: [], anyOrigin: false });
  expect(asked).toEqual(["BOOK"]);
  expect((await searchBooks("Dune", "FOREIGN")).items).toMatchObject([{ title: "Dune" }]);
  expect(asked).toEqual(["BOOK", "FOREIGN"]);
});

test("외국도서에서도 성인 상품은 거른다", async () => {
  answer = () => found(book({ adultYn: "Y" }));
  expect((await searchBooks("x", "FOREIGN")).items).toEqual([]);
});

test("ISBN 은 어느 쪽을 골랐든 그 책이 나온다", async () => {
  answer = () => found(book());
  for (const origin of ["BOOK", "FOREIGN"] as const) {
    const result = await searchBooks(ISBN, origin);
    expect(result.anyOrigin).toBe(true);
    expect(result.items).toHaveLength(1);
  }
  expect(asked).toEqual(["itemDetail", "itemDetail"]);
});

test("결과 없음을 뜻하는 404 는 빈 결과이고, 다른 404 는 오류다", async () => {
  answer = () => nothing();
  expect(await searchItems("없는 책", "FOREIGN")).toEqual([]);
  answer = () => new Response("Not Found", { status: 404 });
  await expect(searchItems("x", "FOREIGN")).rejects.toThrow("404");
});
