import { afterEach, beforeEach, expect, test, vi } from "vitest";

// 문서마다 새로 읽는 값(이 문서에서 닫았는지)이 있어 시험마다 모듈을 새로 부른다
const load = () => import("@/features/rating-hint/rating-hint");
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers({ now: new Date("2027-01-02T00:00:00Z") });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test("추가한 책이 있고 어느 해에도 별점을 준 적이 없을 때만 안내한다", async () => {
  const { needsRatingHint } = await load();
  expect(needsRatingHint([])).toBe(false);
  expect(needsRatingHint([{ ratedYears: [] }, { ratedYears: [] }])).toBe(true);
  expect(needsRatingHint([{ ratedYears: [] }, { ratedYears: [2024] }])).toBe(false);
});

test("닫으면 7일 동안 띄우지 않고, 기기에는 그 시각만 남는다", async () => {
  const stored = new Map<string, string>();
  const storage = {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
  };
  vi.stubGlobal("localStorage", storage);
  (await load()).snoozeRatingHint();
  expect([...stored]).toEqual([["rating-hint-until", String(Date.now() + 7 * DAY)]]);

  // 다시 연 문서
  vi.resetModules();
  const { isRatingHintSnoozed } = await load();
  vi.advanceTimersByTime(7 * DAY - 1000);
  expect(isRatingHintSnoozed()).toBe(true);
  vi.advanceTimersByTime(1000);
  expect(isRatingHintSnoozed()).toBe(false);
  // 알 수 없는 값과 너무 먼 시각은 없는 것으로 친다
  for (const broken of ["?", String(Date.now() + 90 * DAY)]) {
    stored.set("rating-hint-until", broken);
    expect(isRatingHintSnoozed()).toBe(false);
  }
});

test("저장소를 막아 둔 브라우저에서는 이 문서에서만 다시 띄우지 않는다", async () => {
  const blocked = () => {
    throw new Error("막힘");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  const { isRatingHintSnoozed, snoozeRatingHint } = await load();
  expect(isRatingHintSnoozed()).toBe(false);
  snoozeRatingHint();
  expect(isRatingHintSnoozed()).toBe(true);
});
