export interface BookSize {
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
}

interface RawSize {
  width: number | null;
  length: number | null;
  height: number | null;
  pages: number | null;
  /** 이미지의 가로 ÷ 세로. 없으면 null */
  coverRatio: number | null;
  spineRatio: number | null;
}

const DEFAULT_HEIGHT = 205;
const DEFAULT_RATIO = 0.67;
const DEFAULT_THICKNESS = 20;
const MM_PER_PAGE = 20 / 300;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const usable = (v: number | null): v is number => v !== null && v > 0;

/**
 * 예스24의 가로 · 세로 · 높이(mm)를 책의 가로 · 키 · 두께로 바꾼다.
 * 2026-12 에 30권을 재 보니 두께는 모두 `height` 에 있었지만, 실제와 다른 20 이 채워진 책이 많았다.
 * 그래서 책등 이미지가 있으면 그 비율로 두께를 정한다. 이미지가 잘리거나 늘어나지도 않는다.
 * 비어 있으면 이미지 비율 → 쪽수 → 기본값 순서로 정한다.
 */
export function resolveBookSize(raw: RawSize): BookSize {
  let width: number | null = null;
  let height: number | null = null;
  if (usable(raw.width) && usable(raw.length)) {
    const [short, long] = [Math.min(raw.width, raw.length), Math.max(raw.width, raw.length)];
    // 가로로 긴 책은 표지 비율로 알아본다
    const landscape = raw.coverRatio !== null && raw.coverRatio > 1.05;
    [width, height] = landscape ? [long, short] : [short, long];
  }
  height ??= DEFAULT_HEIGHT;
  width ??= height * clamp(raw.coverRatio ?? DEFAULT_RATIO, 0.45, 1.4);

  const thickness =
    raw.spineRatio !== null
      ? height * raw.spineRatio
      : usable(raw.height)
        ? raw.height
        : usable(raw.pages)
          ? raw.pages * MM_PER_PAGE
          : DEFAULT_THICKNESS;

  return {
    widthMm: Math.round(clamp(width, 70, 300)),
    heightMm: Math.round(clamp(height, 90, 330)),
    thicknessMm: Math.round(clamp(thickness, 4, 90)),
  };
}
