type Rgb = readonly [r: number, g: number, b: number];

const DARK_INK = "#1d1916";
const LIGHT_INK = "#f6f0e4";

const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

export const luminance = ([r, g, b]: Rgb) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export const parseHex = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const toHex = (rgb: Rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;

/** 바탕색 위에서 더 잘 읽히는 글자색 */
export const inkOn = (rgb: Rgb) => {
  const l = luminance(rgb);
  return contrast(l, luminance(parseHex(LIGHT_INK))) >= contrast(l, luminance(parseHex(DARK_INK)))
    ? LIGHT_INK
    : DARK_INK;
};

/** 글자가 읽히지 않는 중간 밝기의 색은 대비가 4.5 를 넘을 때까지 어둡거나 밝게 민다 */
export function plateFromRgb(rgb: Rgb) {
  const ink = inkOn(rgb);
  const inkLight = luminance(parseHex(ink));
  const toward = ink === LIGHT_INK ? 0 : 255;
  let [r, g, b] = rgb;
  for (let i = 0; i < 40 && contrast(luminance([r, g, b]), inkLight) < 4.6; i++) {
    r += (toward - r) * 0.05;
    g += (toward - g) * 0.05;
    b += (toward - b) * 0.05;
  }
  return { color: toHex([r, g, b]), ink };
}

// 책장 배경(어두운 갈색)에 묻히지 않는 표지색들
const PLATES = [
  "#7a3b2e",
  "#2f5d62",
  "#b0803a",
  "#4c5f7a",
  "#6b7345",
  "#8c4a5a",
  "#3f6b57",
  "#a65a3a",
  "#5b4e77",
  "#c2a878",
  "#456b8a",
  "#8a6a4f",
  "#d6cbb4",
  "#7d8c7c",
  "#9c3f3f",
  "#38506b",
] as const;

/** ISBN 으로 정해지는 고정 색. 같은 책은 언제나 같은 색이다 */
export function plateFromIsbn(isbn13: string) {
  let hash = 2166136261;
  for (const ch of isbn13) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619) >>> 0;
  return plateFromRgb(parseHex(PLATES[((hash ^ (hash >>> 15)) >>> 0) % PLATES.length] ?? PLATES[0]));
}
