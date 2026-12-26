import type { ShelfBook } from "@/features/bookshelf/types";

// 소개 화면의 예시 책. 제목 · 표지 · 책등 · 크기 모두 지어냈다. 실제 책이나 누구의 기록이 아니다.
// 표지는 그림 파일 없이 여기서 그린다(선이라 어떤 화면에서도 또렷하다)

/** 표지 그림의 크기. 실제 표지의 비율은 책마다 조금 달라 가장자리가 잘릴 수 있다 */
const W = 300;
const H = 440;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, rx = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, stroke: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;

type Sample = readonly [
  /** 줄마다의 제목 */
  title: readonly string[],
  size: readonly [widthMm: number, heightMm: number, thicknessMm: number],
  color: string,
  ink: string,
  rating: number,
  art: string,
];

const SAMPLES: readonly Sample[] = [
  [
    ["돌멩이", "합창단"],
    [128, 188, 16],
    "#d9cbb2",
    "#3b2f25",
    4,
    [
      [70, 380, 62, "#8c7a64"],
      [172, 396, 48, "#5f5244"],
      [250, 372, 70, "#a4907a"],
      [120, 306, 40, "#b86a4b"],
      [206, 290, 34, "#74654f"],
      [160, 240, 22, "#4a3f34"],
    ]
      .map(([x, y, r, fill]) => {
        const [cx, cy, size] = [x as number, y as number, r as number];
        return `${circle(cx, cy, size, fill as string)}<ellipse cx="${cx}" cy="${cy + size * 0.1}" rx="${size * 0.2}" ry="${size * 0.28}" fill="#241b14"/>`;
      })
      .join(""),
  ],
  [
    ["밤 열한 시의", "온실"],
    [135, 205, 27],
    "#12372a",
    "#e4efd9",
    5,
    circle(218, 150, 34, "#f0d78c") +
      path("M30 440V260L150 176L270 260V440Z", "#1f5a43") +
      range(5)
        .map((i) => line(`M${54 + i * 48} 440V${i === 2 ? 190 : 250}`, "#7fb08c", 3))
        .join("") +
      range(4)
        .map((i) =>
          path(
            `M${78 + i * 48} 440C${40 + i * 48} 390 ${60 + i * 48} 340 ${78 + i * 48} 320C${96 + i * 48} 340 ${116 + i * 48} 390 ${78 + i * 48} 440Z`,
            i % 2 ? "#9fce8b" : "#5d9f6c",
          ),
        )
        .join(""),
  ],
  [
    ["모서리가", "둥근 산"],
    [128, 188, 12],
    "#e8a25c",
    "#40210f",
    3,
    circle(204, 196, 46, "#f7e3b4") +
      path("M-20 440V360Q60 210 150 330Q220 240 320 350V440Z", "#c45f3a") +
      path("M-20 440V400Q90 300 190 392Q250 350 320 400V440Z", "#7a3423"),
  ],
  [
    ["계단참의", "고래"],
    [140, 210, 34],
    "#1d3f66",
    "#eaf1f5",
    5,
    range(7)
      .map((i) => rect(i * 44, 412 - i * 34, 320, 40, i % 2 ? "#2d5b8c" : "#356ba3"))
      .join("") +
      path(
        "M48 250C70 170 190 160 226 226C240 200 262 196 280 204C270 226 262 246 236 258C190 300 80 300 48 250Z",
        "#f0b9a0",
      ) +
      circle(92, 236, 5, "#1d3f66"),
  ],
  [
    ["우표 없는", "여름"],
    [120, 180, 10],
    "#f3efe4",
    "#c43d2b",
    4,
    range(6)
      .map((i) =>
        rect(
          60 + (i % 2) * 96,
          176 + Math.floor(i / 2) * 82,
          84,
          70,
          i === 2 ? "#e9e2d0" : ["#f2b84b", "#c43d2b", "#fff", "#3a7ca5", "#e07a5f", "#6a994e"][i]!,
          2,
        ),
      )
      .join("") + rect(60, 258, 84, 70, "#e3dac4", 2),
  ],
  [
    ["창문이", "많은 배"],
    [148, 218, 42],
    "#b3372b",
    "#fbead2",
    4,
    path("M20 300H280L244 400H62Z", "#fbead2") +
      rect(84, 216, 140, 84, "#f2c879") +
      rect(178, 160, 26, 56, "#3a1713") +
      range(12)
        .map((i) => circle(104 + (i % 5) * 25, 238 + Math.floor(i / 5) * 24, 7, "#b3372b"))
        .join("") +
      range(7)
        .map((i) => circle(74 + i * 26, 336, 8, "#b3372b"))
        .join("") +
      line("M0 412Q38 396 75 412T150 412T225 412T300 412", "#f2c879", 8),
  ],
  [
    ["구름을", "개는 법"],
    [130, 195, 18],
    "#8fb8cf",
    "#17303f",
    5,
    range(5)
      .map((i) => rect(56 + i * 6, 368 - i * 40, 188 - i * 12, 34, i % 2 ? "#eaf3f7" : "#fff", 17))
      .join("") +
      circle(120, 178, 26, "#fff") +
      circle(156, 166, 34, "#fff") +
      circle(190, 182, 22, "#fff"),
  ],
  [
    ["달을 접는", "순서"],
    [135, 200, 21],
    "#26233f",
    "#f4ecd0",
    3,
    circle(150, 290, 96, "#f0d58a") +
      path("M150 194A96 96 0 0 1 150 386Z", "#d9b45c") +
      path("M150 290L218 222A96 96 0 0 1 246 290Z", "#fbf0c4") +
      line("M54 290H246M82 222L218 358", "#26233f", 2),
  ],
  [
    ["체크무늬", "섬"],
    [128, 188, 14],
    "#2f7f79",
    "#fff3df",
    4,
    range(24)
      .map((i) => {
        const [column, row] = [i % 6, Math.floor(i / 6)];
        return (column + row) % 2 ? "" : rect(60 + column * 30, 250 + row * 30, 30, 30, "#f6d9a8");
      })
      .join("") +
      line("M150 250C146 220 152 196 160 172", "#7b4a2d", 9) +
      path(
        "M160 172C120 150 96 166 84 190C116 182 140 182 160 172C150 130 176 118 204 124C182 140 172 156 160 172C196 160 222 172 230 198C206 182 182 178 160 172Z",
        "#f2a541",
      ),
  ],
  [
    ["초록 우산", "여섯 개"],
    [132, 195, 24],
    "#efe5cf",
    "#214a35",
    5,
    range(6)
      .map((i) => {
        const [x, y] = [78 + (i % 2) * 144, 224 + Math.floor(i / 2) * 78];
        const fill = ["#2f6b4a", "#4d9465", "#7db58a", "#1d4c36", "#5fa777", "#386f52"][i]!;
        return `${line(`M${x} ${y}V${y + 38}q0 8 -9 8`, "#6b4a30", 4)}${path(`M${x - 52} ${y}A52 46 0 0 1 ${x + 52} ${y}Q${x + 35} ${y - 12} ${x + 17} ${y}Q${x} ${y - 12} ${x - 17} ${y}Q${x - 35} ${y - 12} ${x - 52} ${y}Z`, fill)}`;
      })
      .join(""),
  ],
  [
    ["서랍 속의", "등대"],
    [140, 210, 30],
    "#e4bf4e",
    "#1f2a44",
    4,
    path("M150 214L320 150V280Z", "#fff1b8") +
      path("M126 250H176L192 356H110Z", "#fff") +
      path("M122 278H180L184 306H118Z", "#c8432f") +
      rect(130, 200, 42, 50, "#1f2a44", 4) +
      rect(28, 350, 244, 74, "#7d4a2a", 4) +
      rect(38, 360, 224, 54, "#9a6038", 2) +
      circle(150, 387, 9, "#e4bf4e"),
  ],
  [
    ["물결 사전"],
    [150, 220, 46],
    "#0f4c5c",
    "#e9f4f1",
    3,
    range(8)
      .map((i) => {
        const y = 180 + i * 34;
        return line(
          `M-20 ${y}q30 -24 60 0t60 0t60 0t60 0t60 0t60 0`,
          ["#5fa8a0", "#e9f4f1", "#e36414", "#5fa8a0", "#9fd0c7", "#e9f4f1", "#5fa8a0", "#e36414"][i]!,
          12,
        );
      })
      .join(""),
  ],
  [
    ["귤 상자", "천문대"],
    [128, 188, 17],
    "#33415c",
    "#fbe3c0",
    5,
    range(16)
      .map((i) => circle((i * 83) % 290, 150 + ((i * 47) % 130), 1.5 + (i % 3), "#fbe3c0"))
      .join("") +
      rect(40, 344, 220, 96, "#c98b4f") +
      rect(40, 376, 220, 8, "#8f5a2c") +
      [80, 134, 188, 226]
        .map((x, i) => circle(x, 332 - (i % 2) * 8, 29, i % 2 ? "#f58f29" : "#f7a440"))
        .join("") +
      line("M150 296L210 236", "#fbe3c0", 14),
  ],
  [
    ["긴 복도의", "식물들"],
    [125, 185, 13],
    "#6d3b47",
    "#f7e1d7",
    4,
    path("M96 440L132 220H168L204 440Z", "#8d5564") +
      rect(132, 176, 36, 44, "#f7d08a") +
      range(4)
        .flatMap((i) => [
          path(`M${28 + i * 26} ${440 - i * 56}q-30 -60 0 -96q30 36 0 96Z`, "#86a873"),
          path(`M${272 - i * 26} ${440 - i * 56}q-30 -60 0 -96q30 36 0 96Z`, "#5f8a5b"),
        ])
        .join(""),
  ],
];

const cover = (title: readonly string[], color: string, ink: string, art: string) => {
  const text = title.map((each, i) => `<text x="28" y="${64 + i * 40}">${each}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * 2}" height="${H * 2}" viewBox="0 0 ${W} ${H}">${rect(0, 0, W, H, color)}${art}<g font-family="'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif" font-size="33" font-weight="800" letter-spacing="-1" fill="${ink}">${text}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

export const SAMPLE_BOOKS: ShelfBook[] = SAMPLES.map(
  ([title, [widthMm, heightMm, thicknessMm], color, ink, rating, art], i) => ({
    id: `sample-${i}`,
    isbn13: "",
    itemId: 0,
    title: title.join(" "),
    author: "",
    publisher: "",
    link: "",
    aladinUrl: "",
    coverUrl: cover(title, color, ink, art),
    // 책등은 색과 제목으로 그린다
    spineUrl: null,
    widthMm,
    heightMm,
    thicknessMm,
    color,
    ink,
    status: "ready",
    rating,
    finishedOn: null,
  }),
);
