import { expect, test } from "vitest";
import { withYear } from "@/features/bookshelf/library-memory";
import type { LibraryBook, ShelfBook } from "@/features/bookshelf/types";

const shared = {
  author: "",
  publisher: "",
  coverUrl: null,
  color: "#000",
  ink: "#fff",
  status: "ready" as const,
};
const row = (
  isbn13: string,
  years: number[],
  rating: number | null = null,
  ratedYears = rating === null ? [] : [years[0]!],
): LibraryBook => ({
  ...shared,
  id: `${isbn13}/${years[0]}`,
  isbn13,
  title: isbn13,
  year: years[0]!,
  years,
  rating,
  ratedYears,
});
/** 책장의 책. 크기와 링크는 서재에 쓰지 않는다 */
const entry = (isbn13: string, year: number, rating: number | null = null) =>
  ({ ...shared, id: `${isbn13}/${year}`, isbn13, title: isbn13, rating }) as ShelfBook;

test("달라진 것이 없으면 받은 목록을 그대로 돌려준다", () => {
  const library = [row("가", [2026, 2024], 3), row("나", [2025])];
  expect(withYear(library, { year: 2026, books: [entry("가", 2026, 3)] })).toBe(library);
  expect(withYear(library, { year: 2024, books: [entry("가", 2024)] })).toBe(library);
});

test("별점은 가장 최근 연도의 것을 따른다", () => {
  const library = [row("가", [2026, 2024], 3)];
  expect(withYear(library, { year: 2026, books: [entry("가", 2026, 5)] })).toEqual([
    row("가", [2026, 2024], 5),
  ]);
  // 앞선 해의 별점은 서재에 보이지 않고, 준 적이 있다는 것만 남는다
  const older = withYear([row("가", [2026, 2024])], { year: 2024, books: [entry("가", 2024, 1)] });
  expect(older).toEqual([row("가", [2026, 2024], null, [2024])]);
  expect(withYear(older, { year: 2024, books: [entry("가", 2024)] })).toEqual([row("가", [2026, 2024])]);
});

test("뺀 책은 사라지고, 다른 해에도 있으면 그 해만 빠진다", () => {
  const library = [row("가", [2026]), row("나", [2026, 2024]), row("다", [2025])];
  const next = withYear(library, { year: 2026, books: [] });
  expect(next.map(({ isbn13, year, years }) => [isbn13, year, years])).toEqual([
    ["나", 2024, [2024]],
    ["다", 2025, [2025]],
  ]);
});

test("새로 꽂은 책은 꽂은 순서대로 맨 앞에 오고, 다른 해에 있던 책은 한 줄로 모인다", () => {
  const library = [row("가", [2026]), row("나", [2025], 4), row("다", [2026])];
  const books = [entry("라", 2026), entry("나", 2026), entry("가", 2026), entry("다", 2026)];
  expect(withYear(library, { year: 2026, books })).toEqual([
    row("라", [2026]),
    row("나", [2026, 2025], null, [2025]),
    row("가", [2026]),
    row("다", [2026]),
  ]);
  // 앞선 해에 꽂으면 기록은 최근 연도의 것 그대로다
  expect(withYear(library, { year: 2024, books: [entry("나", 2024)] })[0]).toEqual({
    ...row("나", [2025], 4),
    years: [2025, 2024],
  });
});
