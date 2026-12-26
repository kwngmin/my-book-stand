import { beforeEach, expect, test, vi } from "vitest";
import type { StoredYear } from "@/lib/repository/types";

let stored: StoredYear[] = [];
vi.mock("@/lib/repository", () => ({ getRepository: async () => ({ listYears: async () => stored }) }));
vi.mock("@/features/books/book-info", () => ({ getBooks: async () => [] }));

const { loadShelfYears } = await import("@/features/bookshelf/shelf-data");

// 한국 시간으로는 2024년 1월 1일 새벽
const owner = { id: "me", createdAt: new Date("2023-12-31T16:00:00Z") };

beforeEach(() => {
  stored = [
    { year: 2025, count: 0 },
    { year: 2022, count: 3 },
  ];
});

test("주인에게는 가입 연도(한국 시간)와 둔 연도가 모두 보이고, 책이 있는 최근 연도부터 연다", async () => {
  expect(await loadShelfYears(owner, true)).toEqual({
    years: [2025, 2024, 2022],
    counts: { 2022: 3 },
    first: 2022,
  });
  stored = [];
  expect(await loadShelfYears(owner, true)).toEqual({ years: [2024], counts: {}, first: 2024 });
});

test("남에게는 책이 있는 연도만 보여 가입 연도가 드러나지 않는다", async () => {
  expect(await loadShelfYears(owner, false)).toEqual({ years: [2022], counts: { 2022: 3 }, first: 2022 });
  stored = [];
  expect((await loadShelfYears(owner, false)).years).not.toContain(2024);
});
