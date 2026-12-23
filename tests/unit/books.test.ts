import { describe, expect, test, vi } from "vitest";
import { contrast, luminance, parseHex, plateFromIsbn, plateFromRgb } from "@/features/books/color";
import { resolveBookSize } from "@/features/books/dimensions";
import { isSpineShape, toYes24ImageUrl } from "@/features/books/image-probe";
import { createRateLimiter } from "@/features/books/rate-limiter";
import { isIsbn13, parseItems, toYes24Link } from "@/features/books/yes24-schema";
import { createThrottle } from "@/features/bookshelf/throttle";
import { resolveDemoMode } from "@/lib/demo";
import { createPublicId, isPublicId } from "@/lib/public-id";

const none = { width: null, length: null, height: null, pages: null, coverRatio: null, spineRatio: null };

describe("책 크기", () => {
  test("예스24의 가로 · 세로 · 높이를 가로 · 키 · 두께로 읽는다", () => {
    expect(resolveBookSize({ ...none, width: 145, length: 210, height: 31 })).toEqual({
      widthMm: 145,
      heightMm: 210,
      thicknessMm: 31,
    });
  });
  test("책등 이미지가 있으면 그 비율이 두께가 된다", () => {
    expect(
      resolveBookSize({ ...none, width: 130, length: 200, height: 20, spineRatio: 0.05 }).thicknessMm,
    ).toBe(10);
  });
  test("비어 있으면 쪽수, 그것도 없으면 20mm", () => {
    expect(resolveBookSize({ ...none, pages: 450 }).thicknessMm).toBe(30);
    expect(resolveBookSize(none).thicknessMm).toBe(20);
  });
  test("세트 상자처럼 터무니없는 값은 줄인다", () => {
    expect(resolveBookSize({ ...none, width: 168, length: 212, height: 149 }).thicknessMm).toBe(90);
  });
});

test("대체 책등(표지 모양)은 비율로 걸러낸다", () => {
  expect(isSpineShape(280 / 400)).toBe(false);
  expect(isSpineShape(154 / 220)).toBe(false);
  expect(isSpineShape(34 / 400)).toBe(true);
  expect(isSpineShape(76 / 400)).toBe(true);
});

test("이미지와 링크는 예스24 주소만 받는다", () => {
  expect(toYes24ImageUrl("https://image.yes24.com/goods/1/L")).toBe("https://image.yes24.com/goods/1/L");
  for (const bad of [
    "http://image.yes24.com/a",
    "https://image.yes24.com.evil.kr/a",
    "http://169.254.169.254/",
    "",
    null,
  ]) {
    expect(toYes24ImageUrl(bad)).toBeNull();
  }
  expect(toYes24Link("javascript:alert(1)", 7)).toBe("https://www.yes24.com/product/goods/7");
  expect(toYes24Link("https://evil-yes24.com/x", 7)).toBe("https://www.yes24.com/product/goods/7");
  expect(toYes24Link("https://m.yes24.com/goods/detail/7", 7)).toBe("https://m.yes24.com/goods/detail/7");
});

test("글자는 바탕색 위에서 읽힌다(대비 4.5 이상)", () => {
  for (let i = 0; i < 300; i++) {
    const isbn = `97889${String(i * 7919).padStart(8, "0")}`;
    const { color, ink } = plateFromIsbn(isbn);
    expect(plateFromIsbn(isbn)).toEqual({ color, ink });
    expect(contrast(luminance(parseHex(color)), luminance(parseHex(ink)))).toBeGreaterThanOrEqual(4.5);
  }
  for (let v = 0; v < 256; v += 5) {
    const { color, ink } = plateFromRgb([v, (v * 3) % 256, 255 - v]);
    expect(contrast(luminance(parseHex(color)), luminance(parseHex(ink)))).toBeGreaterThanOrEqual(4.5);
  }
});

test("응답에 모양이 다른 항목이 섞여도 나머지는 살린다", () => {
  const good = { itemId: 1, title: " 책 ", isbn13: "9788966260959", width: null };
  const [item, ...rest] = parseItems([good, { itemId: "x" }, null]);
  expect(rest).toHaveLength(0);
  expect(item).toMatchObject({ title: "책", author: "", width: null, pages: null });
});

test("ISBN 검사", () => {
  expect(isIsbn13("9788966260959")).toBe(true);
  expect(isIsbn13("9788966260958")).toBe(false);
  expect(isIsbn13("8966260950")).toBe(false);
});

test("책장 주소 ID", () => {
  const ids = new Set(Array.from({ length: 2000 }, createPublicId));
  expect(ids.size).toBe(2000);
  expect([...ids].every(isPublicId)).toBe(true);
  expect(isPublicId("../etc/abc")).toBe(false);
});

test("예시 데이터는 운영 빌드와 배포에서 켜지지 않는다", () => {
  expect(resolveDemoMode({ NODE_ENV: "production" })).toBe(false);
  expect(resolveDemoMode({ MBS_DEMO: "1", NODE_ENV: "development" })).toBe(true);
  expect(() => resolveDemoMode({ MBS_DEMO: "1", NODE_ENV: "production" })).toThrow();
  expect(() =>
    resolveDemoMode({ MBS_DEMO: "1", MBS_DEMO_PROD_CHECK: "1", NODE_ENV: "production", VERCEL: "1" }),
  ).toThrow();
});

test("호출 간격을 지키고 사람이 기다리는 요청을 먼저 보낸다", async () => {
  vi.useFakeTimers();
  const limiter = createRateLimiter(250);
  const done: string[] = [];
  const start = Date.now();
  const call = (name: string, priority: "user" | "background") =>
    limiter.acquire(priority).then(() => done.push(`${name}@${Date.now() - start}`));
  void call("a", "background");
  void call("b", "background");
  void call("c", "user");
  await vi.advanceTimersByTimeAsync(1000);
  expect(done).toEqual(["c@0", "a@250", "b@500"]);
  vi.useRealTimers();
});

test("검색 횟수 제한", () => {
  const allow = createThrottle({ limit: 2, windowMs: 1000 });
  expect([allow("a", 0), allow("a", 10), allow("a", 20), allow("b", 20), allow("a", 1100)]).toEqual([
    true,
    true,
    false,
    true,
    true,
  ]);
});
