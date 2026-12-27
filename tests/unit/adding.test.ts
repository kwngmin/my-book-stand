import { expect, test } from "vitest";
import { statusOf, yearChoices, type OwnBooks } from "@/features/ranking/adding";

const own: OwnBooks = { years: [2026, 2019], counts: { 2026: 100, 2019: 1 }, yearsOf: { a: [2019] } };
const none = { adding: {}, shelves: {} };
const filled = Array.from({ length: 100 }, (_, i) => `book${i}`);

test("고를 수 있는 연도는 순위의 연도와 내 독서기록부의 연도다. 남의 기록은 섞이지 않는다", () => {
  expect(yearChoices(none, null, null, [2026, 2025])).toEqual([2026, 2025]);
  const store = { adding: {}, shelves: { "me/2011": ["a"], "other/2010": ["a"] } };
  expect(yearChoices(store, "me", own, [2026, 2025])).toEqual([2026, 2025, 2019, 2011]);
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
