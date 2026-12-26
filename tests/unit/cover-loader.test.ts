import { expect, test } from "vitest";
import { preloadOrder, preloadPlan } from "@/features/bookshelf/cover-loader";

test("통신과 메모리가 넉넉할 때만 여러 권을 미리 받는다", () => {
  expect(preloadPlan({})).toMatchObject({ ahead: 3, behind: 2, delay: 0 });
  expect(preloadPlan({ effectiveType: "4g", downlink: 1.6 })).toMatchObject({ ahead: 2, behind: 1 });
  expect(preloadPlan({ deviceMemory: 2 })).toMatchObject({ ahead: 2, behind: 1 });
  expect(preloadPlan({ saveData: true, downlink: 10 })).toMatchObject({ ahead: 0, behind: 0 });
  expect(preloadPlan({ effectiveType: "3g" })).toMatchObject({ ahead: 0, behind: 0 });
});

test("펼칠 책부터, 가는 쪽을 먼저 받는다", () => {
  const plan = preloadPlan({});
  expect(preloadOrder(10, 1, plan, 100)).toEqual([10, 11, 12, 9, 13, 8]);
  expect(preloadOrder(10, -1, plan, 100)).toEqual([10, 9, 8, 11, 7, 12]);
  expect(preloadOrder(0, 1, plan, 2)).toEqual([0, 1]);
});
