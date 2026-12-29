import { describe, expect, it } from "vitest";
import { PRESSED, springAt, springSteps } from "@/features/bookshelf/cover-press";

const FAST = { damping: 0.9, stiffness: 1400 };
const DEFAULT = { damping: 0.9, stiffness: 700 };

describe("누름의 스프링", () => {
  it("떠난 크기와 빠르기에서 이어진다", () => {
    const from = { x: 0.98, v: -0.0004 };
    expect(springAt(from, 1, DEFAULT, 0)).toEqual(from);
    const soon = springAt(from, 1, DEFAULT, 0.001);
    expect((soon.x - from.x) / 0.001).toBeCloseTo(from.v, 6);
  });

  it("도중에 읽어 다시 떠나도 한 번에 간 것과 같다", () => {
    const half = springAt({ x: 1, v: 0 }, PRESSED, FAST, 40);
    const twice = springAt(half, PRESSED, FAST, 30);
    const once = springAt({ x: 1, v: 0 }, PRESSED, FAST, 70);
    expect(twice.x).toBeCloseTo(once.x, 10);
    expect(twice.v).toBeCloseTo(once.v, 10);
  });

  it("목표에서 끝나고, 눈에 띄게 넘치지 않으며, 400ms 안에 멎는다", () => {
    for (const [from, to, spring] of [
      [1, PRESSED, FAST],
      [PRESSED, 1, DEFAULT],
    ] as const) {
      const steps = springSteps({ x: from, v: 0 }, to, spring);
      expect(steps[0]).toBe(from);
      expect(steps.at(-1)).toBe(to);
      expect(steps.length).toBeLessThan(50);
      for (const x of steps) {
        expect(x).toBeGreaterThan(PRESSED - 0.001);
        expect(x).toBeLessThan(1.001);
      }
    }
  });
});
