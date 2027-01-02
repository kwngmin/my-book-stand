import { afterEach, expect, test, vi } from "vitest";
import {
  keptLibrary,
  loadLibrary,
  syncLibrary,
  whileSaving,
  withYear,
} from "@/features/bookshelf/library-memory";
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

afterEach(() => vi.unstubAllGlobals());
/** 서재의 요청을 붙들어 두고 원하는 때에 답한다 */
function holdLibrary() {
  const answers: ((books: LibraryBook[]) => Promise<void>)[] = [];
  const asked = () =>
    new Promise<Response>((resolve) =>
      answers.push(async (books) => {
        resolve(Response.json({ books }));
        await new Promise((done) => setTimeout(done));
      }),
    );
  vi.stubGlobal("fetch", vi.fn(asked));
  return answers;
}
const hold = () => {
  let finish = () => {};
  const save = new Promise<void>((resolve) => (finish = resolve));
  return { save, finish };
};

test("저장하는 동안 묻고 받은 첫 목록에도 방금 준 별점이 있고, 다시 묻지 않는다", async () => {
  const answers = holdLibrary();
  const { save, finish } = hold();
  syncLibrary("별점", { year: 2026, books: [entry("가", 2026, 4)] });
  const saving = whileSaving("별점", save);
  void loadLibrary("별점");
  await answers[0]!([row("가", [2026]), row("나", [2025])]);
  const rated = [row("가", [2026], 4), row("나", [2025])];
  expect(keptLibrary("별점")).toEqual(rated);
  finish();
  await saving;
  expect(keptLibrary("별점")).toEqual(rated);
  expect(answers).toHaveLength(1);
});

test("저장하지 못해 되돌린 별점은 늦게 온 첫 목록에 남지 않는다", async () => {
  const answers = holdLibrary();
  void loadLibrary("되돌림");
  syncLibrary("되돌림", { year: 2026, books: [entry("가", 2026, 4)] });
  syncLibrary("되돌림", { year: 2026, books: [entry("가", 2026)] });
  await answers[0]!([row("가", [2026])]);
  expect(keptLibrary("되돌림")).toEqual([row("가", [2026])]);
});

test("첫 목록을 기다리는 동안 여러 해에서 넣고 뺀 책이 모두 맞는다", async () => {
  const answers = holdLibrary();
  void loadLibrary("여러 해");
  syncLibrary("여러 해", { year: 2026, books: [entry("다", 2026)] });
  syncLibrary("여러 해", { year: 2025, books: [] });
  await answers[0]!([row("나", [2025]), row("가", [2024])]);
  expect(keptLibrary("여러 해")).toEqual([row("다", [2026]), row("가", [2024])]);
});

test("고친 뒤에 물어 받은 첫 목록은 그대로 쓴다", async () => {
  const answers = holdLibrary();
  syncLibrary("나중", { year: 2026, books: [] });
  void loadLibrary("나중");
  // 다른 기기에서 추가한 책이다
  await answers[0]!([row("가", [2026])]);
  expect(keptLibrary("나중")).toEqual([row("가", [2026])]);
});
