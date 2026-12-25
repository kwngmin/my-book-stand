import { expect, test } from "vitest";
import { imageAt, isSharperCopy, needsSharp } from "@/features/bookshelf/sharp-image";

const size = (naturalWidth: number, naturalHeight: number) => ({ naturalWidth, naturalHeight });

test("L 주소만 다른 크기로 바꾼다", () => {
  expect(imageAt("https://image.yes24.com/goods/1/L", "XL")).toBe("https://image.yes24.com/goods/1/XL");
  expect(imageAt("https://image.yes24.com/goods/1/SIDE/L", "XL")).toBe(
    "https://image.yes24.com/goods/1/SIDE/XL",
  );
  expect(imageAt("https://image.yes24.com/momo/Noimg_M.jpg", "XL")).toBeNull();
});

test("L 을 늘려 그릴 때만 XL 을 받는다", () => {
  expect(needsSharp(323, 3)).toBe(true);
  expect(needsSharp(483, 1)).toBe(true);
  expect(needsSharp(323, 1)).toBe(false);
  expect(needsSharp(144, 3)).toBe(false);
});

test("L 과 같은 그림일 때만 겹친다", () => {
  // 2026-12 에 받은 실제 크기
  expect(isSharperCopy(size(712, 1200), size(237, 400))).toBe(true);
  expect(isSharperCopy(size(441, 600), size(294, 400))).toBe(true);
  expect(isSharperCopy(size(65, 1200), size(21, 400))).toBe(true);
  // 대체 이미지: 표지 · 책등
  expect(isSharperCopy(size(420, 600), size(280, 400))).toBe(false);
  expect(isSharperCopy(size(420, 600), size(34, 400))).toBe(false);
  // 다른 그림, 더 크지 않은 그림
  expect(isSharperCopy(size(900, 1200), size(268, 400))).toBe(false);
  expect(isSharperCopy(size(268, 400), size(268, 400))).toBe(false);
});
