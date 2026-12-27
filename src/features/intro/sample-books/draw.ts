// 예시 책의 표지를 그리는 붓. 자리와 크기의 단위는 모두 mm(책의 실제 크기)다

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const each = (n: number, draw: (i: number) => string) => range(n).map(draw).join("");

/** 소수 둘째 자리까지만 적어 글을 짧게 한다 */
const r = (n: number) => String(Math.round(n * 100) / 100);

export const rect = (x: number, y: number, w: number, h: number, fill: string, more = "") =>
  `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" fill="${fill}" ${more}/>`;
export const circle = (x: number, y: number, radius: number, fill: string, more = "") =>
  `<circle cx="${r(x)}" cy="${r(y)}" r="${r(radius)}" fill="${fill}" ${more}/>`;
export const oval = (x: number, y: number, rx: number, ry: number, fill: string, more = "") =>
  `<ellipse cx="${r(x)}" cy="${r(y)}" rx="${r(rx)}" ry="${r(ry)}" fill="${fill}" ${more}/>`;
export const path = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
export const line = (d: string, stroke: string, width: number, more = "") =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
export const group = (more: string, inside: string) => `<g ${more}>${inside}</g>`;

/** 가운데에서 a 도 쪽으로 radius 만큼 간 자리. 0 은 위쪽, 시계 방향 */
export const polar = (cx: number, cy: number, radius: number, a: number) => {
  const angle = ((a - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)] as const;
};
export const at = (cx: number, cy: number, radius: number, a: number) =>
  polar(cx, cy, radius, a).map(r).join(" ");
/** a 도에서 b 도까지의 부채꼴 */
export const wedge = (cx: number, cy: number, radius: number, a: number, b: number) =>
  `M${r(cx)} ${r(cy)}L${at(cx, cy, radius, a)}A${r(radius)} ${r(radius)} 0 ${b - a > 180 ? 1 : 0} 1 ${at(cx, cy, radius, b)}Z`;

interface Lettering {
  /** 굵기 */
  w?: number;
  /** 자간(글자 크기에 대한 비율) */
  ls?: number;
  anchor?: "middle" | "end";
  /** 세로쓰기. x 는 줄의 가운데, y 는 첫 글자의 위 */
  down?: boolean;
  /** 명조 */
  serif?: boolean;
}
export const text = (
  x: number,
  y: number,
  size: number,
  words: string,
  fill: string,
  { w = 800, ls = -0.03, anchor, down, serif }: Lettering = {},
) =>
  `<text x="${r(x)}" y="${r(y)}" font-size="${size}" fill="${fill}" font-weight="${w}" letter-spacing="${ls}em"${anchor ? ` text-anchor="${anchor}"` : ""}${down ? ' writing-mode="vertical-rl"' : ""}${serif ? ' data-serif=""' : ""}>${words}</text>`;
/** 여러 줄 */
export const lines = (
  x: number,
  y: number,
  size: number,
  leading: number,
  words: readonly string[],
  fill: string,
  look?: Lettering,
) => words.map((row, i) => text(x, y + i * leading, size, row, fill, look)).join("");

/** 번호로 정해지는 0~1 의 수. 그릴 때마다 같아야 서버와 브라우저의 그림이 어긋나지 않는다 */
export const chance = (i: number) => {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
};

type Stop = readonly [offset: number, color: string];
const stops = (list: readonly Stop[]) =>
  list.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join("");
/** 이름(id)은 그리는 자리마다 달라야 한다. ID 를 적어 두면 그릴 때 바꾼다 */
export const ID = "~";
export const linear = (name: string, x2: number, y2: number, ...list: Stop[]) =>
  `<linearGradient id="${ID}${name}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops(list)}</linearGradient>`;
export const radial = (name: string, cx: number, cy: number, radius: number, ...list: Stop[]) =>
  `<radialGradient id="${ID}${name}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${radius}">${stops(list)}</radialGradient>`;
export const paint = (name: string) => `url(#${ID}${name})`;
