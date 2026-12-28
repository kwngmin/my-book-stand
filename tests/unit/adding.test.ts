import { expect, test } from "vitest";
import { currentYear, openYears } from "@/features/bookshelf/limits";
import { countsOf, statusOf, type OwnBooks } from "@/features/ranking/adding";

const own: OwnBooks = { counts: { 2026: 100, 2019: 1 }, yearsOf: { a: [2019] } };
const none = { adding: {}, shelves: {} };
const filled = Array.from({ length: 100 }, (_, i) => `book${i}`);

test("고를 수 있는 연도는 한국 시간으로 올해부터 2024년까지고, 앞선 해는 책이 있거나 보고 있을 때만 순서대로 나온다", () => {
  expect(openYears(currentYear(new Date("2026-12-31T14:59:59Z")))).toEqual([2026, 2025, 2024]);
  expect(openYears(2026, { 1987: 2, 2025: 1, 2011: 0, 2019: 1 })).toEqual([2026, 2025, 2024, 2019, 1987]);
  expect(openYears(2026, { 2019: 1 }, 2011, 2026)).toEqual([2026, 2025, 2024, 2019, 2011]);
  // 서울은 자정을 넘겼다
  expect(openYears(currentYear(new Date("2026-12-31T15:00:00Z")))[0]).toBe(2027);
});

test("이 탭에서 넣고 뺀 것까지 더해 연도마다의 권수를 센다", () => {
  const shelves = { "me/2019": [], "me/2011": ["a", "b"], "you/2010": ["a"] };
  expect(countsOf({ ...none, shelves }, "me", own)).toEqual({ 2026: 100, 2019: 0, 2011: 2 });
  expect(countsOf(none, null, null)).toEqual({});
});

test("연도마다 추가할 수 있는지, 이미 추가했는지, 가득 찼는지를 가린다", () => {
  const state = (store: Parameters<typeof statusOf>[0], year: number, book = "a") =>
    statusOf(store, "me", own, year, book).state;
  expect(state(none, 2019)).toBe("added");
  expect(state(none, 2019, "b")).toBe("idle");
  expect(state(none, 2025)).toBe("idle");
  expect(state(none, 2026)).toBe("full");
  // 이 탭에서 넣고 뺀 것이 먼저 읽어 둔 것을 이긴다
  expect(state({ ...none, shelves: { "me/2019": [] } }, 2019)).toBe("idle");
  expect(state({ ...none, shelves: { "me/2026": ["a"] } }, 2026)).toBe("added");
  expect(state({ ...none, shelves: { "me/2025": filled } }, 2025)).toBe("full");
  // 저장하는 중인 연도와 책에서만 저장 중이다
  const saving = { ...none, adding: { "me/2025/a": { state: "saving" as const } } };
  expect(state(saving, 2025)).toBe("saving");
  expect(state(saving, 2025, "b")).toBe("idle");
  expect(state(saving, 2024)).toBe("idle");
});
