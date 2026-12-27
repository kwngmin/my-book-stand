import { expect, test } from "vitest";
import { EYE, fillsFrame, standBook, STAND_WIDTH, TURN } from "@/features/ranking/standing-book";

/** 가운데에서 바라볼 때, x 만큼 옆에서 depth 만큼 뒤로 물러난 점이 화면에 보이는 가로 자리 */
const seenAt = (x: number, depth: number) => STAND_WIDTH / 2 + ((x - STAND_WIDTH / 2) * EYE) / (EYE + depth);
const [sin, cos] = [Math.sin((TURN * Math.PI) / 180), Math.cos((TURN * Math.PI) / 180)];

test("두께가 달라도 보이는 책의 폭은 같고, 아주 얇거나 두꺼운 책도 책등과 앞표지가 모두 보인다", () => {
  for (const thicknessMm of [4, 9, 22, 48, 90]) {
    const { thickness, edge, cover } = standBook({ thicknessMm, heightMm: 200 });
    expect(seenAt(edge - thickness * sin, thickness * cos)).toBeCloseTo(0, 6);
    expect(seenAt(edge + cover * cos, cover * sin)).toBeCloseTo(STAND_WIDTH, 6);
    expect(edge / STAND_WIDTH).toBeGreaterThan(0.08);
    expect(edge / STAND_WIDTH).toBeLessThan(0.23);
  }
});

test("보통 책은 칸을 채우고, 정사각형이나 가로로 긴 책은 자르지 않는다", () => {
  const fills = (widthMm: number, heightMm: number) => fillsFrame({ widthMm, heightMm }, 2 / 3);
  expect([fills(128, 188), fills(152, 225), fills(210, 280)]).toEqual([true, true, true]);
  expect([fills(200, 200), fills(280, 210), fills(100, 220)]).toEqual([false, false, false]);
});
