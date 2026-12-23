/** 책의 자리와 크기를 숫자로만 계산한다. DOM 을 재지 않는다. */

export interface SizedBook {
  id: string;
  widthMm: number;
  heightMm: number;
  thicknessMm: number;
}

export interface ShelfGeometry {
  scale: number;
  ids: readonly string[];
  indexOf: ReadonlyMap<string, number>;
  /** 책 줄 위에서 각 책의 왼쪽 끝 · 가운데 · 두께(px) */
  lefts: readonly number[];
  centers: readonly number[];
  thicknesses: readonly number[];
  coverWidths: readonly number[];
  heights: readonly number[];
}

/** 화면에서 책등이 이보다 좁아지지 않는다(px) */
export const MIN_SPINE = 18;
/** 이보다 얇은 책은 누르는 자리를 이만큼 넓게 잡는다(px) */
const MIN_TARGET = 28;

export function buildGeometry(books: readonly SizedBook[], scale: number): ShelfGeometry {
  const lefts: number[] = [];
  const centers: number[] = [];
  const thicknesses: number[] = [];
  let x = 0;
  for (const book of books) {
    const t = Math.max(MIN_SPINE, Math.round(book.thicknessMm * scale));
    lefts.push(x);
    centers.push(x + t / 2);
    thicknesses.push(t);
    x += t;
  }
  return {
    scale,
    ids: books.map((book) => book.id),
    indexOf: new Map(books.map((book, i) => [book.id, i])),
    lefts,
    centers,
    thicknesses,
    coverWidths: books.map((book) => Math.round(book.widthMm * scale)),
    heights: books.map((book) => Math.round(book.heightMm * scale)),
  };
}

const sameList = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

export const isSameGeometry = (a: ShelfGeometry, b: ShelfGeometry) =>
  a === b ||
  (a.scale === b.scale &&
    sameList(a.ids, b.ids) &&
    sameList(a.thicknesses, b.thicknesses) &&
    sameList(a.coverWidths, b.coverWidths) &&
    sameList(a.heights, b.heights));

export interface StageLayout {
  /** 1mm 를 몇 px 로 그릴지. 모든 책이 같은 값을 써서 실제 비율을 지킨다 */
  scale: number;
  /** 펼친 책이 올라서는 높이(px) */
  lift: number;
}

/** 책 이름 · 별점 · 링크가 놓이는 윗자리(px) */
export const CAPTION_HEIGHT = 156;
const MAX_SCALE = 2.3;
const MIN_SCALE = 0.6;
/** 책이 몇 권 없어도 지나치게 커지지 않게 하는 기준 키(mm) */
const REFERENCE_HEIGHT = 215;

/** 가장 큰 책이 올라서도 책 이름과 겹치지 않고, 표지 양옆으로 다른 책이 보이는 크기 */
export function fitStage(width: number, height: number, books: readonly SizedBook[]): StageLayout {
  const tallest = Math.max(REFERENCE_HEIGHT, ...books.map((book) => book.heightMm));
  const widest = Math.max(1, ...books.map((book) => book.widthMm));
  const lift = Math.round(Math.min(56, height * 0.08));
  const scale = Math.min(MAX_SCALE, (height - CAPTION_HEIGHT - lift) / tallest, (width * 0.64) / widest);
  return { scale: Math.max(MIN_SCALE, scale), lift };
}

/** pos 에서 가운데가 가장 가까운 책. 책이 없으면 -1 */
export function nearestIndex(centers: readonly number[], pos: number): number {
  let lo = 0;
  let hi = centers.length - 1;
  if (hi < 0) return -1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (centers[mid]! < pos) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && pos - centers[lo - 1]! <= centers[lo]! - pos ? lo - 1 : lo;
}

export interface ShelfWindow {
  first: number;
  end: number;
}

/** 이만큼(px) 움직일 때마다 그릴 범위를 다시 정한다 */
export const WINDOW_STEP = 240;
/** 화면 밖으로 미리 그려 두는 폭(px) */
export const OVERSCAN = 420;

/** pos 근처에서 실제로 그릴 책의 범위 [first, end) */
export function getShelfWindow(geometry: ShelfGeometry, pos: number, halfView: number): ShelfWindow {
  const { centers } = geometry;
  const step = Math.floor(pos / WINDOW_STEP) * WINDOW_STEP;
  const from = step - halfView - OVERSCAN;
  const to = step + WINDOW_STEP + halfView + OVERSCAN;
  const first = centers.findIndex((center) => center >= from);
  const end = centers.findIndex((center) => center > to);
  return { first: first === -1 ? centers.length : first, end: end === -1 ? centers.length : end };
}

/** 얇은 책은 바로 옆을 눌러도 잡히게 한다. x 는 책 줄 위의 자리(px) */
export function preferThinNeighbor(geometry: ShelfGeometry, index: number, x: number): number {
  const isThinHit = (i: number) => {
    const t = geometry.thicknesses[i];
    return t !== undefined && t < MIN_TARGET && Math.abs(geometry.centers[i]! - x) <= MIN_TARGET / 2;
  };
  if ((geometry.thicknesses[index] ?? 0) < MIN_TARGET) return index;
  return [index - 1, index + 1].find(isThinHit) ?? index;
}
