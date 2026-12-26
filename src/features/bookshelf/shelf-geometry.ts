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

export function buildGeometry(
  books: readonly SizedBook[],
  scale: number,
  maxHeight = Infinity,
  maxWidth = Infinity,
): ShelfGeometry {
  const scales = books.map((book) => Math.min(scale, maxHeight / book.heightMm, maxWidth / book.widthMm));
  const lefts: number[] = [];
  const centers: number[] = [];
  const thicknesses: number[] = [];
  let x = 0;
  for (const [i, book] of books.entries()) {
    const t = Math.max(MIN_SPINE, Math.round(book.thicknessMm * scales[i]!));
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
    coverWidths: books.map((book, i) => Math.round(book.widthMm * scales[i]!)),
    heights: books.map((book, i) => Math.round(book.heightMm * scales[i]!)),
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
  /** 1mm 를 몇 px 로 그릴지. 화면 크기로만 정해서, 책을 넣고 빼도 다른 책의 크기가 바뀌지 않는다 */
  scale: number;
  /** 펼친 책이 올라서는 높이(px) */
  lift: number;
  /** 이보다 크거나 넓은 책(문제집 · 화보)만 비율을 지킨 채 줄인다(px) */
  maxHeight: number;
  maxWidth: number;
  /** 화면이 낮아 책 이름을 책 옆에 두는지(가로로 든 휴대폰 · 크게 확대한 화면) */
  side: boolean;
  /** 책 이름 · 별점의 글자를 한 단계 줄이는지. 낮은 화면에서 표지가 너무 작아지지 않게 한다 */
  compact: boolean;
}

/** 책 이름 · 별점과 표지까지의 간격이 놓이는 윗자리(px). 제목이 두 줄이어도 들어간다 */
const CAPTION_HEIGHT = 180;
const COMPACT_CAPTION_HEIGHT = 142;
const COMPACT_BELOW_HEIGHT = 560;
/** 왼쪽 위 · 오른쪽 위 버튼의 높이. 넓은 화면에서는 제목이 버튼까지 닿지 않으므로 비워 두지 않는다(px) */
const BAR = 44;
const BAR_BELOW_WIDTH = 900;
/** 펼친 책 아래에 구매 · 빼기 버튼이 들어가는 높이(px) */
const MIN_LIFT = 52;
const MAX_LIFT = 60;
const SIDE_BELOW_HEIGHT = 380;
const SIDE_MIN_WIDTH = 540;
const MAX_SCALE = 2.3;
const MIN_SCALE = 0.5;
/** 보통 책의 크기(mm). 거의 모든 단행본이 이 안에 들어온다 */
const TYPICAL_HEIGHT = 225;
const TYPICAL_WIDTH = 152;

export function fitStage(width: number, height: number): StageLayout {
  const side = height < SIDE_BELOW_HEIGHT && width >= SIDE_MIN_WIDTH;
  const compact = height < COMPACT_BELOW_HEIGHT;
  // 옆에 둘 때는 버튼도 책 이름 아래로 가므로 조금만 올라선다
  const lift = Math.round(side ? height * 0.08 : Math.min(MAX_LIFT, Math.max(MIN_LIFT, height * 0.08)));
  const bar = width < BAR_BELOW_WIDTH ? BAR : 12;
  const above = side ? 10 : bar + (compact ? COMPACT_CAPTION_HEIGHT : CAPTION_HEIGHT);
  const maxHeight = Math.max(100, height - lift - above);
  const maxWidth = width * (side ? 0.36 : 0.74);
  const scale = Math.min(MAX_SCALE, maxHeight / TYPICAL_HEIGHT, (width * (side ? 0.3 : 0.6)) / TYPICAL_WIDTH);
  return { scale: Math.max(MIN_SCALE, scale), lift, maxHeight, maxWidth, side, compact };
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
