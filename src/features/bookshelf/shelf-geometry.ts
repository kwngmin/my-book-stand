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
  /** 다 펼쳤을 때 올라서는 높이(px). raise 가 정한다 */
  lifts: readonly number[];
  /** 책장의 높이(px). 바뀌면 책 이름이 옮겨 가므로 책도 함께 옮긴다 */
  ceiling: number;
}

/** 화면에서 책등이 이보다 좁아지지 않는다(px) */
export const MIN_SPINE = 18;
/** 이보다 얇은 책은 누르는 자리를 이만큼 넓게 잡는다(px) */
const MIN_TARGET = 28;

/** 책 추가 버튼이 떠 있는 오른쪽 아래. 펼친 책이 width 보다 좁거나 height 보다 낮으면(위로 비켜서면) 닿지 않는다(px) */
export interface Corner {
  width: number;
  height: number;
}

export function buildGeometry(
  books: readonly SizedBook[],
  scale: number,
  maxHeight = Infinity,
  maxWidth = Infinity,
  corner: Corner | null = null,
): ShelfGeometry {
  const scales = books.map(({ widthMm, heightMm }) =>
    Math.min(
      scale,
      maxHeight / heightMm,
      maxWidth / widthMm,
      corner ? Math.max(corner.width / widthMm, corner.height / heightMm) : Infinity,
    ),
  );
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
    lifts: books.map(() => 0),
    ceiling: 0,
  };
}

const sameList = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** 책이 올라서는 높이만 빼고 같은지 */
export const isSameRow = (a: ShelfGeometry, b: ShelfGeometry) =>
  a === b ||
  (a.scale === b.scale &&
    sameList(a.ids, b.ids) &&
    sameList(a.thicknesses, b.thicknesses) &&
    sameList(a.coverWidths, b.coverWidths) &&
    sameList(a.heights, b.heights));

export const isSameRise = (a: ShelfGeometry, b: ShelfGeometry) =>
  a.ceiling === b.ceiling && sameList(a.lifts, b.lifts);

/** 책 이름 · 별점 · 구매 버튼의 글자와 줄 높이(px). 그리는 크기와 책이 올라서는 높이를 모두 여기서 정한다 */
export interface CaptionSize {
  title: number;
  titleLine: number;
  meta: number;
  metaLine: number;
  /** 지은이 줄과 별점 사이. 별점 아래의 판매처 줄과 떨어진 만큼 띄운다 */
  starGap: number;
  star: number;
  starHit: number;
  /** 구매 버튼을 누르는 높이 */
  links: number;
  /** 구매 버튼과 펼친 책 사이 */
  bookGap: number;
  /** 위의 연도 줄과 제목 사이에 적어도 비우는 높이 */
  above: number;
}
const LARGE_CAPTION: CaptionSize = {
  title: 30,
  titleLine: 39,
  meta: 16,
  metaLine: 24,
  starGap: 5,
  star: 38,
  starHit: 42,
  links: 44,
  bookGap: 7,
  above: 8,
};
const CAPTION: CaptionSize = { ...LARGE_CAPTION, title: 26, titleLine: 34, above: 16 };
const COMPACT_CAPTION: CaptionSize = {
  title: 22,
  titleLine: 28,
  meta: 15,
  metaLine: 19,
  starGap: 4,
  star: 34,
  starHit: 36,
  links: 40,
  bookGap: 4,
  above: 4,
};
/** 낮지만 넓은 화면. 내비게이션이 왼쪽에 있어 휴대폰보다 자리가 남는다 */
const LOW_CAPTION: CaptionSize = { ...COMPACT_CAPTION, above: 8 };
export const META_GAP = 2;
/** 별점과 구매 버튼 사이(px). 누르는 자리끼리 이만큼 비워, 별을 누르려다 판매처가 열리지 않게 한다 */
export const LINKS_GAP = 8;

/** 제목이 lines 줄일 때 제목의 윗변부터 펼친 책의 윗변까지(px) */
const captionHeight = (size: CaptionSize, lines: number) =>
  size.titleLine * lines +
  META_GAP +
  size.metaLine +
  size.starGap +
  size.starHit +
  LINKS_GAP +
  size.links +
  size.bookGap;

export interface StageLayout {
  /** 1mm 를 몇 px 로 그릴지. 화면 크기로만 정해서, 책을 넣고 빼도 다른 책의 크기가 바뀌지 않는다 */
  scale: number;
  /** 책의 크기를 정할 때 올라설 자리로 비우는 높이(px). 옆 배치에서는 모든 책이 이만큼 올라선다 */
  lift: number;
  /** 이보다 크거나 넓은 책(문제집 · 화보)만 비율을 지킨 채 줄인다(px) */
  maxHeight: number;
  maxWidth: number;
  /** 떠 있는 책 추가 버튼을 비켜 가는 크기. 레일이 있는 넓은 화면은 책이 버튼에 닿지 않으므로 null */
  corner: Corner | null;
  /** 화면이 낮아 책 이름을 책 옆에 두는지(가로로 든 휴대폰 · 크게 확대한 화면) */
  side: boolean;
  /** 아주 낮아(작은 휴대폰을 가로로) 옆에 둔 제목을 한 줄로 줄이는지 */
  short: boolean;
  /** 책장의 높이(px). 선반에서 책 이름의 윗변까지이고, 책장의 최대 높이를 넘지 않는다 */
  height: number;
  /** 화면이 책장보다 높아 남는 자리 중 선반 아래로 보내는 높이(px) */
  below: number;
  /** 책 이름의 윗변. 어떤 책을 펼쳐도 움직이지 않는다(px) */
  captionTop: number;
  caption: CaptionSize;
  /** 제목이 이 폭(px)을 넘으면 두 줄이 된다. 옆 배치에서는 쓰지 않는다 */
  titleWidth: number;
  /** 책 이름 줄들의 양옆 여백(px). 위쪽 줄과 나란히 서면 그 줄의 화면 이름과 목록 열기를 비켜난다 */
  captionInset: number;
  /** 양옆 화살표의 가운데. 펼친 보통 책의 가운데에 맞춘다(선반에서부터 px) */
  arrow: number;
}

const COMPACT_BELOW_HEIGHT = 600;
const SIDE_BELOW_HEIGHT = 410;
const SIDE_MIN_WIDTH = 540;
const SHORT_BELOW_HEIGHT = 225;
/** 이보다 좁으면 휴대폰. 내비게이션 바가 아래에 있어 높이가 모자란다 */
const PHONE_WIDTH = 640;
/** 보통 책이 올라서는 높이(px). 자리가 모자라면 MIN_LIFT 까지 덜 올라서서 책의 크기를 지킨다 */
const MAX_LIFT = 56;
const MIN_LIFT = 3;
/** 위쪽 줄까지 올라간 책장에서는 책을 이만큼까지 줄여서라도 올라선다. 덜 올라서면 빠르게 넘길 때 책이 책 정보에 닿는다 */
const HEAD_SCALE = 0.975;
const MAX_SCALE = 2.3;
const MIN_SCALE = 0.5;
/** 보통 책의 크기(mm). 거의 모든 단행본이 이 안에 들어온다 */
const TYPICAL_HEIGHT = 225;
const TYPICAL_WIDTH = 152;
/**
 * 책장의 최대 높이. 펼친 책의 윗변이 선반에서 이만큼(mm, 책과 같은 비율)보다 높이 올라가지 않는다.
 * 화면이 더 높으면 책장을 키우지 않고 위아래를 똑같이 비운다. 낮출수록 작은 책이 덜 떠오르지만 큰 판형이 더 줄고,
 * 258 아래로는 휴대폰에서 보통 단행본까지 줄어든다
 */
const MAX_SHELF_MM = 260;
/** 떠 있는 책 추가 버튼(56px)과 화면 가장자리의 여백(16px). 내비게이션 바에서도 16px 떨어져 있다 */
const FAB_REACH = 72;
/** 휴대폰에서 책장 아래의 출처 한 줄과 여백(px). globals.css 의 --note-height */
const NOTE = 24;
/** 내비게이션 바와 책장의 바닥 사이. 출처와 선반(6px)이 있다 */
const BELOW_SHELF = NOTE + 6;
/** 제목의 가장 긴 줄(px)과 양옆 여백 */
const MAX_TITLE_WIDTH = 672;
const CAPTION_PADDING = 20;
/** 위쪽 줄의 높이와, 그 줄의 화면 이름 · 목록 열기가 양 끝에서 차지하는 폭(px) */
const HEAD_HEIGHT = 56;
const HEAD_SIDE = 116;

/**
 * width 는 레일을 뺀 화면의 폭, height 는 위쪽 줄과 아래의 연도 줄 · 출처 · 내비게이션 바를 뺀 높이.
 * underHead 면 위쪽 줄은 빼지 않는다. 가운데가 비어 있어 책 이름이 그 줄까지 올라간다. 아래의 연도 줄에 내준 높이를 여기서 되찾는다.
 * railed 는 내비게이션이 왼쪽의 레일인지. 레일이 있으면 휴대폰의 배치를 쓰지 않는다
 */
export function fitStage(
  width: number,
  height: number,
  railed = width >= PHONE_WIDTH,
  underHead = false,
): StageLayout {
  const side = height < SIDE_BELOW_HEIGHT && (railed || width >= SIDE_MIN_WIDTH);
  const phone = !side && !railed;
  const short = side && height < SHORT_BELOW_HEIGHT;
  const widest = Math.min(MAX_SCALE, (width * (side ? 0.3 : 0.6)) / TYPICAL_WIDTH);
  const wanted = widest * TYPICAL_HEIGHT;
  const highest = Math.min(MAX_LIFT, height * 0.08);
  // 가로로 든 휴대폰에서는 출처 한 줄만큼 덜 올라서서 책의 크기를 지킨다
  const lowLift = Math.max(MIN_LIFT, Math.round((height + NOTE) * 0.08) - NOTE);
  // 휴대폰에서는 글자를 줄여서라도 책을 크게 그린다
  const compact = phone
    ? height - MIN_LIFT - CAPTION.above - captionHeight(CAPTION, 2) < wanted
    : height < COMPACT_BELOW_HEIGHT;
  const caption = compact ? (phone || side ? COMPACT_CAPTION : LOW_CAPTION) : phone ? CAPTION : LARGE_CAPTION;
  // 위쪽 줄까지 올라간 책장에서는 책 이름이 앱바의 경계에 붙어 보이지 않게 더 띄운다
  const clear = underHead ? (compact ? 12 : 16) : caption.above;
  const info = captionHeight(caption, 2);
  const above = side ? 4 : clear + info;
  // 높이 올라서느라 책이 작아지는 화면에서는 덜 올라선다
  const lift = Math.round(
    side
      ? lowLift
      : Math.min(highest, Math.max(MIN_LIFT, height - above - wanted * (underHead ? HEAD_SCALE : 1))),
  );
  const room = Math.max(100, height - lift - above);
  const scale = Math.max(MIN_SCALE, Math.min(widest, room / TYPICAL_HEIGHT));
  const maxWidth = width * (side ? 0.36 : phone ? 0.74 : 0.6);
  const middle = (TYPICAL_HEIGHT * scale) / 2;
  const common = { scale, lift, maxWidth, side, short, caption };
  if (side) {
    // 책 이름은 책 옆에서 두 줄짜리 제목이 가운데에 오는 자리에 둔다
    const captionTop = Math.max(
      0,
      Math.round((height - captionHeight(caption, short ? 1 : 2) + caption.bookGap) / 2),
    );
    return {
      ...common,
      corner: null,
      maxHeight: room,
      height,
      below: 0,
      captionTop,
      titleWidth: 0,
      captionInset: 0,
      arrow: lift + middle,
    };
  }
  const top = Math.min(lift + room, Math.round(MAX_SHELF_MM * scale));
  const shelf = Math.min(height - clear, top + info);
  // 위아래를 똑같이 비우되, 위에는 연도 줄과의 여백을 먼저 남긴다
  const below = Math.max(0, Math.min(Math.round((height - shelf) / 2), height - shelf - clear));
  const captionTop = height - below - shelf;
  const captionInset = underHead && captionTop < HEAD_HEIGHT ? HEAD_SIDE : CAPTION_PADDING;
  return {
    ...common,
    // 큰 판형은 절반만 올라서고 그만큼 크게 남는다
    maxHeight: top - Math.round(lift / 2),
    corner: phone
      ? { width: width - 2 * FAB_REACH, height: top - Math.max(0, FAB_REACH - BELOW_SHELF - below) }
      : null,
    height: shelf,
    below,
    captionTop,
    captionInset,
    titleWidth: Math.min(MAX_TITLE_WIDTH, width - 2 * captionInset),
    arrow: top - middle,
  };
}

/** 펼친 책이 올라서는 높이를 책마다 정한다. 책의 윗변이 그 책의 정보 바로 아래에 온다. lines 는 제목의 줄 수 */
export function raise(
  geometry: ShelfGeometry,
  { side, lift, height, caption }: StageLayout,
  lines: readonly number[],
): ShelfGeometry {
  return {
    ...geometry,
    ceiling: height,
    lifts: geometry.heights.map((book, i) =>
      side ? lift : Math.max(0, height - captionHeight(caption, lines[i] ?? 1) - book),
    ),
  };
}

/** 올라서는 높이를 부르는 쪽이 정한다(소개 화면) */
export const stand = (geometry: ShelfGeometry, liftOf: (height: number) => number): ShelfGeometry => ({
  ...geometry,
  lifts: geometry.heights.map(liftOf),
});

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
