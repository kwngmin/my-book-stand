import {
  at,
  chance,
  circle,
  each,
  group,
  ID,
  line,
  linear,
  lines,
  oval,
  paint,
  path,
  polar,
  radial,
  rect,
  text,
  wedge,
} from "./draw";

// 소개 화면의 예시 책. 제목 · 표지 · 책등 · 크기 · 별점 모두 지어냈다. 실제 책이나 누구의 기록이 아니다.
// 책마다 그림의 언어를 다르게 했다 — 종이접기 도면, 판화, 도형, 무늬, 글자만, 박을 찍은 천…

export interface Sample {
  title: string;
  /** 가로 · 세로 · 두께(mm) */
  size: readonly [w: number, h: number, t: number];
  /** 책등의 바탕색과 글자색 */
  color: string;
  ink: string;
  rating: number;
  /** 책등에 두르는 띠: [위에서부터의 자리(%), 굵기(%), 색] */
  bands?: readonly (readonly [top: number, height: number, color: string])[];
  /** 책등 아래의 작은 그림(10×10) */
  mark?: string;
  /** 앞표지. size 의 가로 × 세로를 그림판으로 쓴다 */
  art: string;
}

// ── 달을 접는 순서 ── 종이접기 도면. 둥근 종이를 접으면 달이 이지러진다
const moon = (() => {
  /** 지름 2R 인 종이의 오른쪽을 접는 금(k: 가운데에서 R 의 몇 배)에서 넘긴다 */
  const folded = (R: number, k: number) => {
    const x = R * k;
    const y = Math.sqrt(R * R - x * x);
    const [a, b] = [`${x.toFixed(2)} ${(-y).toFixed(2)}`, `${x.toFixed(2)} ${y.toFixed(2)}`];
    return {
      rest: `M${a}A${R} ${R} 0 ${k > 0 ? 1 : 0} 0 ${b}Z`,
      flap: `M${a}A${R} ${R} 0 ${k > 0 ? 0 : 1} 0 ${b}Z`,
      gone: `M${a}A${R} ${R} 0 ${k > 0 ? 0 : 1} 1 ${b}`,
      crease: `M${a}L${b}`,
    };
  };
  const big = folded(47, 0.34);
  return (
    radial("a", 58, 112, 116, [0, "#4a4585"], [0.5, "#2b2755"], [1, "#191733"]) +
    linear("b", 1, 1, [0, "#fff8e0"], [0.55, "#f1dca0"], [1, "#d9b566"]) +
    linear("c", 1, 0, [0, "#e3c47c"], [1, "#b98f45"]) +
    rect(0, 0, 128, 196, paint("a")) +
    each(30, (i) =>
      circle(
        chance(i) * 128,
        58 + chance(i + 40) * 96,
        0.25 + chance(i + 80) * 0.5,
        "#f4ecd0",
        'opacity=".75"',
      ),
    ) +
    group(
      'transform="translate(64 107) rotate(-24)"',
      line(big.gone, "#cdbd8a", 0.5, 'stroke-dasharray="2 1.8"') +
        path(big.rest, paint("b")) +
        line("M-33 -33L10 10M-47 0H15M-33 33L10 -10", "#d6bd7f", 0.35) +
        path(big.flap, "#7a5b26", 'opacity=".28" transform="translate(-1.6 .8)"') +
        path(big.flap, paint("c")) +
        line(big.crease, "#fff8e0", 0.7) +
        line("M40 -14C34 -26 20 -28 8 -20", "#f3e2ae", 0.7) +
        path("M8 -20l5.4 -.2l-2.8 -4.4Z", "#f3e2ae"),
    ) +
    each(5, (i) => {
      const small = folded(5.4, [0.99, 0.62, 0.36, 0.14, -0.04][i]!);
      return group(
        `transform="translate(${21 + i * 21.5} 169) rotate(-24)"`,
        path(small.rest, "#f3e2ae") + path(small.flap, "#c39a4e"),
      );
    }) +
    lines(13, 31, 19.5, 21.5, ["달을 접는", "순서"], "#fff5d8") +
    text(115, 18.5, 4.4, "시집", "#cdbd8a", { w: 700, ls: 0.06, anchor: "end" }) +
    each(5, (i) =>
      text(21 + i * 21.5, 184, 4.2, String(i + 1), "#cdbd8a", { w: 700, ls: 0, anchor: "middle" }),
    )
  );
})();

// ── 밤 열한 시의 온실 ── 불 켜진 유리집
const greenhouse = (() => {
  const leaf = (x: number, y: number, size: number, turn: number, fill: string) =>
    path(
      `M0 0C${-size * 0.42} ${-size * 0.3} ${-size * 0.34} ${-size * 0.8} 0 ${-size}C${size * 0.34} ${-size * 0.8} ${size * 0.42} ${-size * 0.3} 0 0Z`,
      fill,
      `transform="translate(${x} ${y}) rotate(${turn})"`,
    );
  const plant = (x: number, size: number, n: number, fill: string) =>
    each(n, (i) => leaf(x, 184, size * (1 - Math.abs(i - (n - 1) / 2) * 0.09), (i - (n - 1) / 2) * 21, fill));
  const roof = (x: number) => 72 + Math.abs(x - 67.5) * 0.86;
  return (
    radial("a", 67, 168, 100, [0, "#ffe9a6"], [0.45, "#d9b85c"], [1, "#4f7a45"]) +
    radial("b", 67, 120, 150, [0, "#1d5442"], [1, "#0b2a21"]) +
    rect(0, 0, 135, 205, paint("b")) +
    path("M0 205V194L18 184H117L135 194V205Z", "#d9b85c", 'opacity=".32"') +
    path("M18 184V114.6L67.5 72L117 114.6V184Z", paint("a")) +
    plant(35, 58, 7, "#2f6a45") +
    plant(98, 66, 7, "#24573a") +
    plant(68, 44, 9, "#123f2d") +
    plant(24, 30, 5, "#0b2a21") +
    plant(112, 32, 5, "#0b2a21") +
    each(7, (i) =>
      line(`M${18 + i * 16.5} 184V${roof(18 + i * 16.5).toFixed(1)}`, "#0b2a21", i % 3 ? 0.7 : 1.3),
    ) +
    line("M18 114.6H117M18 149H117M34.5 100.4H100.5M51 86.2H84", "#0b2a21", 0.8) +
    line("M18 184V114.6L67.5 72L117 114.6V184Z", "#0b2a21", 2) +
    rect(0, 184, 135, 1.2, "#0b2a21") +
    text(115, 14, 15, "밤 열한 시의", "#f1f3dc", { down: true, ls: 0.02 }) +
    text(97, 14, 15, "온실", "#f1f3dc", { down: true, ls: 0.02 }) +
    text(14, 21, 4.4, "소설", "#b9d3a8", { w: 700, ls: 0.06 }) +
    circle(30, 44, 9, "#f7e7b0") +
    circle(34.5, 41.5, 8.2, "#164638")
  );
})();

// ── 모서리가 둥근 산 ── 도형 세 개
const mountain =
  rect(0, 0, 120, 186, "#eea457") +
  circle(86, 82, 15, "#fbe7bd") +
  rect(-38, -38, 76, 76, "#c9512f", 'rx="15" transform="translate(38 156) rotate(45)"') +
  rect(-46, -46, 92, 92, "#8c2f22", 'rx="18" transform="translate(94 192) rotate(45)"') +
  rect(-30, -30, 60, 60, "#4e1a17", 'rx="12" transform="translate(28 204) rotate(45)"') +
  lines(12, 28, 18.5, 20, ["모서리가", "둥근 산"], "#40140d") +
  text(108, 17, 4.2, "산문", "#40140d", { w: 700, ls: 0.06, anchor: "end" });

// ── 계단참의 고래 ── 두 도로 찍은 판화
const whale =
  rect(0, 0, 140, 210, "#efe5d3") +
  each(7, (i) => rect(i * 20, 196 - i * 17, 140, 17.2, i % 2 ? "#3466a8" : "#1f4a86")) +
  rect(0, 196, 140, 14, "#1f4a86") +
  // 겹쳐 찍은 두 번째 색. 섞는 그리기(mix-blend-mode)는 책이 움직일 때 무거워 비치는 색으로 칠한다
  group(
    'fill-opacity=".9"',
    path(
      "M10 132C10 104 34 84 66 86C90 87 106 100 113 114C116 106 114 98 107 92C117 90 124 95 126 102C130 96 136 95 142 99C139 108 131 113 124 114C123 132 104 152 74 154C38 156 10 150 10 132Z",
      "#f0836c",
    ) + line("M16 140C40 148 66 146 88 134M18 146C40 153 62 152 78 146", "#e2604c", 1.1),
  ) +
  circle(33, 118, 1.9, "#1f4a86") +
  line("M62 80C61 70 56 67 51 68M64 80C65 68 71 65 76 67", "#f0836c", 2.2) +
  lines(13, 33, 22, 24, ["계단참의", "고래"], "#1f4a86") +
  text(127, 20, 4.4, "장편소설", "#1f4a86", { w: 700, ls: 0.04, anchor: "end" });

// ── 우표 없는 여름 ── 부치지 않은 봉투
const stamp = (() => {
  const strip = (y: number) =>
    each(13, (i) => path(`M${i * 10 - 4} ${y}h5l-3 5h-5Z`, i % 2 ? "#c9412d" : "#2f6690"));
  const [x, y, w, h] = [50, 24, 56, 68];
  return (
    rect(0, 0, 120, 180, "#f7f1e3") +
    strip(0) +
    strip(175) +
    rect(x, y, w, h, "#e6dcc6") +
    each(9, (i) => circle(x + i * 7, y, 2, "#f7f1e3") + circle(x + i * 7, y + h, 2, "#f7f1e3")) +
    each(10, (i) => circle(x, y + 2.5 + i * 7, 2, "#f7f1e3") + circle(x + w, y + 2.5 + i * 7, 2, "#f7f1e3")) +
    rect(x + 6, y + 6, w - 12, h - 12, "#f7f1e3") +
    each(5, (i) => line(`M4 ${52 + i * 6}q9 -5 18 0t18 0t18 0t18 0`, "#46586a", 0.9, 'opacity=".8"')) +
    circle(86, 64, 17, "none", 'stroke="#46586a" stroke-width="1" opacity=".8"') +
    circle(86, 64, 12.6, "none", 'stroke="#46586a" stroke-width=".6" opacity=".8"') +
    text(86, 66, 5.4, "8.17", "#46586a", { anchor: "middle", ls: 0.02 }) +
    lines(12, 130, 19, 22, ["우표 없는", "여름"], "#c9412d", { serif: true, ls: -0.05 }) +
    text(12, 166, 4.2, "산문집", "#46586a", { w: 700, ls: 0.06 })
  );
})();

// ── 창문이 많은 배 ── 포스터
const ship =
  rect(0, 0, 148, 218, "#b43a27") +
  each(5, (i) => rect(98 - i * 19, 78 + i * 3.4, 60, 2.2, "#d96c4c", 'opacity=".55"')) +
  rect(92, 84, 15, 34, "#231a22") +
  rect(92, 92, 15, 7, "#f4cd7c") +
  rect(68, 92, 13, 26, "#231a22") +
  rect(68, 98, 13, 6, "#f4cd7c") +
  rect(44, 116, 84, 17, "#f8e8cc") +
  rect(34, 133, 100, 17, "#efd9b4") +
  rect(24, 150, 116, 17, "#f8e8cc") +
  each(3, (row) =>
    each(9 + row * 2, (i) =>
      rect(
        49 - row * 10 + i * 8.6,
        120.5 + row * 17,
        4.6,
        8,
        chance(row * 20 + i) > 0.62 ? "#f0b13f" : "#5b2a2c",
        'rx="2.3"',
      ),
    ),
  ) +
  path("M8 167H148V206H34C20 206 12 190 8 167Z", "#231a22") +
  each(13, (i) => circle(28 + i * 9.4, 180, 2.2, i % 4 === 1 ? "#f0b13f" : "#6d4a4a")) +
  path("M0 198q9 -6 18.5 0t18.5 0t18.5 0t18.5 0t18.5 0t18.5 0t18.5 0t18.5 0V218H0Z", "#f4cd7c") +
  lines(13, 36, 25, 26, ["창문이", "많은 배"], "#f8e8cc", { ls: -0.05 }) +
  text(135, 20, 4.6, "장편소설", "#f8d9b0", { w: 700, ls: 0.04, anchor: "end" });

// ── 구름을 개는 법 ── 빨래처럼 갠 구름
const clouds = (() => {
  const fold = (y: number, x: number, w: number, tone: string, shade: string) =>
    rect(x, y, w, 13.5, tone, 'rx="6.75"') +
    line(`M${x + 9} ${y + 6.8}H${x + w - 5}`, shade, 0.7) +
    path(`M${x + 6.75} ${y}a6.75 6.75 0 0 0 0 13.5a4 6.75 0 0 0 0 -13.5Z`, shade);
  return (
    linear("a", 0, 1, [0, "#7fb0c8"], [0.7, "#c5dde2"], [1, "#e9efe6"]) +
    rect(0, 0, 130, 195, paint("a")) +
    oval(65, 178, 46, 3.4, "#6d9bb1", 'opacity=".45"') +
    fold(163, 24, 82, "#ffffff", "#d3e2e8") +
    fold(150, 28, 77, "#f4f7f4", "#cbdce3") +
    fold(137, 25, 79, "#ffffff", "#d3e2e8") +
    fold(124, 30, 72, "#f4f7f4", "#cbdce3") +
    fold(111, 28, 76, "#ffffff", "#d3e2e8") +
    path(
      "M34 110C26 110 24 100 32 97C31 87 43 82 50 88C54 76 74 75 79 87C88 82 99 88 97 98C104 100 103 110 95 110Z",
      "#ffffff",
    ) +
    path("M34 110C26 110 24 100 32 97C33 104 60 106 97 98C104 100 103 110 95 110Z", "#dfeaed") +
    text(65, 35, 17, "구름을", "#1c3a4b", { anchor: "middle" }) +
    text(65, 54, 17, "개는 법", "#1c3a4b", { anchor: "middle" }) +
    text(65, 66, 4.2, "살림 산문", "#1c3a4b", { w: 700, ls: 0.06, anchor: "middle" })
  );
})();

// ── 체크무늬 섬 ── 천으로 싼 공책
const gingham =
  rect(0, 0, 128, 188, "#f3ead6") +
  each(7, (i) => rect(4 + i * 18.4, 0, 9.2, 188, "#27766e", 'opacity=".62"')) +
  each(11, (i) => rect(0, 2 + i * 18.4, 128, 9.2, "#27766e", 'opacity=".62"')) +
  rect(24, 48, 80, 84, "#f8f1e0", 'rx="2"') +
  rect(26.6, 50.6, 74.8, 78.8, "none", 'rx="1" stroke="#27766e" stroke-width=".7"') +
  path("M42 86C50 78 78 78 86 86Z", "#27766e") +
  line("M36 89.5H92M42 93H86", "#27766e", 1) +
  line("M64 82C63 74 65 69 68 65", "#8c5a34", 1.8) +
  path(
    "M68 65C60 58 53 61 50 67C57 65 62 65 68 65C64 57 72 53 79 56C75 60 72 62 68 65C77 62 83 66 85 72C79 69 74 67 68 65Z",
    "#e8953a",
  ) +
  text(64, 110, 13, "체크무늬 섬", "#1c544f", { anchor: "middle", ls: -0.04 }) +
  text(64, 120, 4, "여행기", "#27766e", { w: 700, ls: 0.1, anchor: "middle" });

// ── 초록 우산 여섯 개 ── 위에서 내려다본 거리
const umbrellas = (() => {
  const greens = [
    ["#1e4d37", "#2f6b4c"],
    ["#5b9468", "#76ab7d"],
    ["#2f6b4c", "#4b875f"],
    ["#8db98a", "#a7cba0"],
    ["#3c7855", "#5b9468"],
    ["#163e2c", "#285f43"],
  ] as const;
  const top = (cx: number, cy: number, i: number) =>
    circle(cx + 2.4, cy + 3.4, 26.5, "#cbbf9f", 'opacity=".6"') +
    each(8, (k) => {
      const a = k * 45 + i * 13;
      return path(
        `M${cx} ${cy}L${at(cx, cy, 28, a)}Q${at(cx, cy, 24, a + 22.5)} ${at(cx, cy, 28, a + 45)}Z`,
        greens[i]![k % 2]!,
      );
    }) +
    circle(cx, cy, 1.5, "#efe6cf");
  return (
    rect(0, 0, 132, 195, "#ece2c9") +
    each(6, (i) => top(36 + (i % 2) * 61, 74 + Math.floor(i / 2) * 47 + (i % 2) * 8 - 4, i)) +
    text(12, 25, 15.5, "초록 우산 여섯 개", "#1e4d37", { ls: -0.05 }) +
    text(12, 35, 4.2, "단편집", "#1e4d37", { w: 700, ls: 0.06 })
  );
})();

// ── 서랍 속의 등대 ── 불빛이 새는 서랍장
const lighthouse =
  rect(0, 0, 140, 210, "#dfa93e") +
  path("M70 87L-10 58V122Z", "#f6dc92") +
  path("M70 87L150 58V122Z", "#f6dc92") +
  rect(18, 146, 104, 64, "#6e3a22") +
  each(2, (i) => rect(24, 169 + i * 22, 92, 17, "#8d5030") + circle(70, 177.5 + i * 22, 2.3, "#dfa93e")) +
  path("M12 136H128L123 158H17Z", "#a8653d") +
  rect(12, 132, 116, 5, "#4c2517") +
  path("M60.4 134L64 92H76L79.6 134Z", "#fbf3dd") +
  path("M63 104H77L78.2 117H61.8Z", "#c4432c") +
  rect(61.6, 80, 16.8, 13, "#4c2517", 'rx="1"') +
  rect(64.4, 82, 11.2, 9.4, "#fffbe8") +
  path("M60 80L70 70L80 80Z", "#c4432c") +
  circle(70, 147, 2.6, "#dfa93e") +
  lines(12, 32, 21, 22.5, ["서랍 속의", "등대"], "#4c2517") +
  text(128, 19, 4.4, "소설", "#4c2517", { w: 700, ls: 0.06, anchor: "end" });

// ── 물결 사전 ── 천에 박을 찍은 두꺼운 책
const waves =
  linear("a", 1, 1, [0, "#12586a"], [1, "#0a3b48"]) +
  rect(0, 0, 150, 220, paint("a")) +
  rect(10, 10, 130, 200, "none", 'stroke="#d9b466" stroke-width=".9"') +
  rect(12.6, 12.6, 124.8, 194.8, "none", 'stroke="#d9b466" stroke-width=".35"') +
  group(
    'stroke="#d9b466" stroke-width=".8" fill="none"',
    each(9, (row) =>
      each(6, (i) => {
        const [cx, cy] = [25 + i * 20 + (row % 2) * 10, 138 + row * 7];
        return cx > 130
          ? ""
          : `<path d="M${cx - 10} ${cy}a10 10 0 0 1 20 0M${cx - 6} ${cy}a6 6 0 0 1 12 0M${cx - 2.4} ${cy}a2.4 2.4 0 0 1 4.8 0"/>`;
      }),
    ),
  ) +
  text(75, 72, 27, "물결", "#ecd193", { anchor: "middle", ls: 0.18 }) +
  text(75, 101, 27, "사전", "#ecd193", { anchor: "middle", ls: 0.18 }) +
  text(75, 34, 4.6, "제7판", "#d9b466", { w: 700, ls: 0.2, anchor: "middle" }) +
  line("M62 112H88", "#d9b466", 0.6);

// ── 귤 상자 천문대 ── 별자리표
const tangerines = (() => {
  const stars = [
    [30, 92, 7],
    [58, 74, 10],
    [92, 90, 13],
    [74, 120, 18],
    [104, 144, 8],
    [38, 142, 12],
  ] as const;
  const links = [[0, 1], [1, 2], [2, 3], [3, 5], [5, 0], [3, 4]] as const; // prettier-ignore
  return (
    rect(0, 0, 128, 188, "#26345a") +
    each(4, (i) => circle(70, 112, 28 + i * 19, "none", 'stroke="#4f639a" stroke-width=".4"')) +
    each(12, (i) => line(`M${at(70, 112, 28, i * 30)}L${at(70, 112, 110, i * 30)}`, "#3d4f82", 0.35)) +
    line(
      links.map(([a, b]) => `M${stars[a][0]} ${stars[a][1]}L${stars[b][0]} ${stars[b][1]}`).join(""),
      "#f6e3bd",
      0.6,
    ) +
    stars
      .map(
        ([x, y, R], i) =>
          circle(x, y, R, i % 2 ? "#f08a24" : "#f7a53c") +
          circle(x - R * 0.28, y - R * 0.3, R * 0.5, "#ffc36b", 'opacity=".55"') +
          path(
            `M${x} ${(y - R).toFixed(1)}q${(R * 0.7).toFixed(1)} ${(-R * 0.55).toFixed(1)} ${(R * 1.05).toFixed(1)} 0q${(-R * 0.6).toFixed(1)} ${(R * 0.35).toFixed(1)} ${(-R * 1.05).toFixed(1)} 0Z`,
            "#5f9a5a",
          ),
      )
      .join("") +
    lines(12, 30, 18, 20, ["귤 상자", "천문대"], "#fbe9c8") +
    text(12, 176, 4.2, "소설", "#c3cbe4", { w: 700, ls: 0.06 }) +
    text(116, 176, 4.2, "N 33° 22′", "#c3cbe4", { w: 700, ls: 0.06, anchor: "end" })
  );
})();

// ── 긴 복도의 식물들 ── 소실점
const corridor = (() => {
  const [vx, vy] = [62, 104];
  const frame = (k: number) => [vx - vx * k, vy - vy * k, 125 * k, 185 * k] as const;
  const tones = ["#713042", "#80394b", "#904658", "#a35867", "#ba7078", "#d6938c", "#f3c9ab"];
  return (
    tones.map((tone, i) => rect(...frame(0.78 ** (i * 1.35)), tone)).join("") +
    each(5, (i) => {
      const k = 0.78 ** (i * 1.35 + 0.5);
      const [x, y, w, h] = frame(k);
      const floor = y + h;
      const green = ["#1f4a3a", "#2b5d46", "#3a7153", "#4f8663", "#6d9f77"][i]!;
      const size = 46 * k;
      const plant = (px: number) =>
        each(5, (n) =>
          path(
            `M0 0C${-size * 0.2} ${-size * 0.4} ${-size * 0.16} ${-size * 0.85} 0 ${-size}C${size * 0.16} ${-size * 0.85} ${size * 0.2} ${-size * 0.4} 0 0Z`,
            green,
            `transform="translate(${px.toFixed(1)} ${(floor - size * 0.3).toFixed(1)}) rotate(${(n - 2) * 24})"`,
          ),
        ) +
        path(
          `M${(px - size * 0.17).toFixed(1)} ${(floor - size * 0.34).toFixed(1)}h${(size * 0.34).toFixed(1)}l${(-size * 0.05).toFixed(1)} ${(size * 0.34).toFixed(1)}h${(-size * 0.24).toFixed(1)}Z`,
          "#e9b796",
        );
      return plant(x + w * 0.09) + plant(x + w * 0.91);
    }) +
    text(62.5, 30, 16, "긴 복도의", "#fbe5d3", { anchor: "middle" }) +
    text(62.5, 48, 16, "식물들", "#fbe5d3", { anchor: "middle" })
  );
})();

// ── 돌멩이 합창단 ── 오려 붙인 종이
const stones = (() => {
  const singer = (x: number, y: number, s: number, tone: string, turn: number, open: number) =>
    group(
      `transform="translate(${x} ${y}) rotate(${turn}) scale(${s})"`,
      path("M-20 4C-22 -12 -8 -19 5 -17C18 -15 23 -4 20 8C17 19 -2 20 -11 16C-16 14 -19 11 -20 4Z", tone) +
        circle(-6, -4, 1.3, "#2b2018") +
        circle(6, -5, 1.3, "#2b2018") +
        oval(0, 5, 2.8, open, "#2b2018"),
    );
  return (
    rect(0, 0, 128, 188, "#d8c3a0") +
    singer(28, 100, 0.8, "#b7603f", -8, 4) +
    singer(64, 92, 0.95, "#77695a", 4, 5.6) +
    singer(101, 101, 0.85, "#e4d8c0", 10, 3.4) +
    singer(40, 130, 1.05, "#4c4239", 6, 6) +
    singer(88, 132, 1.15, "#9d8469", -6, 4.4) +
    singer(18, 164, 1.15, "#efe5d1", 8, 5.4) +
    singer(62, 170, 1.25, "#c98352", -4, 6.4) +
    singer(108, 169, 1.2, "#5d5145", 6, 3.6) +
    lines(12, 31, 21, 22, ["돌멩이", "합창단"], "#33261b") +
    text(116, 19, 4.2, "그림책", "#33261b", { w: 700, ls: 0.06, anchor: "end" })
  );
})();

// ── 모과가 익는 속도 ── 다섯 번 찍은 같은 열매
const quince = (() => {
  const tones = ["#7d8f3b", "#a3a43a", "#c8b63a", "#e3bd35", "#eaa62b"];
  return (
    rect(0, 0, 130, 200, "#f4ecd4") +
    tones
      .map((tone, i) => {
        const y = 60 + i * 30;
        return (
          path(
            `M65 ${y - 15}C88 ${y - 19} 108 ${y - 8} 106 ${y + 6}C104 ${y + 20} 80 ${y + 24} 64 ${y + 20}C44 ${y + 23} 24 ${y + 16} 24 ${y + 2}C24 ${y - 12} 46 ${y - 18} 65 ${y - 15}Z`,
            tone,
            'fill-opacity=".84"',
          ) + line(`M65 ${y - 15}c-1 -3 0 -5 2 -7`, "#5a4422", 1.2)
        );
      })
      .join("") +
    text(65, 24, 13, "모과가 익는 속도", "#4a4a1c", { anchor: "middle", ls: -0.04 })
  );
})();

// ── 소금 기차 ── 비워 둔 책
const salt =
  linear("a", 0, 1, [0, "#dfe3e1"], [0.64, "#f1f0ea"], [0.642, "#e3e6e3"], [1, "#f6f5f0"]) +
  rect(0, 0, 132, 200, paint("a")) +
  group(
    "",
    each(5, (i) => rect(38 + i * 9.4, 122.4, 8.4, 5, i === 0 ? "#b9402e" : "#3a4650", 'rx=".8"')) +
      each(5, (i) =>
        rect(38 + i * 9.4, 129.4, 8.4, 4, i === 0 ? "#b9402e" : "#3a4650", 'rx=".8" opacity=".16"'),
      ),
  ) +
  line("M0 128H132", "#8f9a9c", 0.3) +
  text(101, 22, 15, "소금 기차", "#2c363d", { down: true, serif: true, ls: 0.08 }) +
  text(85, 23, 4.2, "장편소설", "#68757a", { w: 700, down: true, ls: 0.14 });

// ── 단추 세는 밤 ── 흩어진 단추
const buttons = (() => {
  const tones = ["#e4572e", "#f2c14e", "#e9e0cd", "#5a8f8b", "#b98bb0", "#7f9fc4"];
  const button = (x: number, y: number, R: number, tone: string, turn: number) =>
    circle(x, y, R, tone) +
    circle(
      x,
      y,
      R * 0.74,
      "none",
      `stroke="#1b1917" stroke-opacity=".28" stroke-width="${(R * 0.1).toFixed(2)}"`,
    ) +
    group(
      `transform="rotate(${turn} ${x.toFixed(1)} ${y.toFixed(1)})" fill="#1b1917"`,
      [-1, 1]
        .map((a) =>
          [-1, 1]
            .map(
              (b) =>
                `<circle cx="${(x + a * R * 0.22).toFixed(1)}" cy="${(y + b * R * 0.22).toFixed(1)}" r="${(R * 0.12).toFixed(1)}"/>`,
            )
            .join(""),
        )
        .join(""),
    );
  return (
    rect(0, 0, 120, 180, "#1b1917") +
    each(20, (i) => {
      const [column, row] = [i % 4, Math.floor(i / 4)];
      return button(
        16 + column * 29.5 + (chance(i) - 0.5) * 9,
        74 + row * 24 + (chance(i + 30) - 0.5) * 8,
        6.5 + chance(i + 60) * 5,
        tones[Math.floor(chance(i + 90) * 6)]!,
        chance(i + 7) * 90,
      );
    }) +
    lines(12, 29, 18, 20, ["단추 세는", "밤"], "#f3ead8") +
    text(108, 18, 4.2, "시집", "#b9ad9c", { w: 700, ls: 0.06, anchor: "end" })
  );
})();

// ── 연필 깎는 천문학자 ── 깎인 부스러기의 은하
const pencil = (() => {
  const [cx, cy] = [66, 122];
  const tones = ["#f0c987", "#e58f65", "#fbf0d8", "#c96a4e"];
  /** 비스듬히 본 은하 위의 자리 */
  const spot = (radius: number, a: number) => {
    const [x, y] = polar(0, 0, radius, a);
    return `${x.toFixed(1)} ${(y * 0.6).toFixed(1)}`;
  };
  return (
    radial("a", cx, cy, 92, [0, "#8a6a8c"], [0.32, "#4d3f68"], [1, "#272038"]) +
    rect(0, 0, 135, 205, paint("a")) +
    each(30, (i) =>
      circle(
        chance(i + 5) * 135,
        60 + chance(i + 45) * 140,
        0.3 + chance(i) * 0.4,
        "#f7ead0",
        'opacity=".6"',
      ),
    ) +
    group(
      `transform="translate(${cx} ${cy}) rotate(-16)"`,
      each(66, (i) => {
        const radius = 7 + i * 0.92;
        const a = i * 11.5 + (i % 2) * 180;
        const reach = 300 / radius + 5;
        return path(
          `M${spot(radius, a)}Q${spot(radius * 1.12, a + reach / 2)} ${spot(radius * 1.03, a + reach)}Q${spot(radius * 0.94, a + reach / 2)} ${spot(radius, a)}Z`,
          tones[i % 4]!,
          `stroke="${tones[i % 4]}" stroke-width="${(0.4 + i * 0.011).toFixed(2)}" stroke-linejoin="round"`,
        );
      }),
    ) +
    group(
      `transform="translate(${cx} ${cy}) rotate(-52)"`,
      path("M0 0L15 -5.4V5.4Z", "#f4dcb4") +
        path("M0 0L5.2 -1.9V1.9Z", "#231d30") +
        rect(15, -5.4, 90, 10.8, "#dd9f2c") +
        rect(15, -5.4, 90, 3.6, "#f7ce69") +
        rect(15, 1.8, 90, 3.6, "#c2831e"),
    ) +
    lines(12, 28, 17, 19, ["연필 깎는", "천문학자"], "#fbf0d8") +
    text(12, 193, 4.2, "장편소설", "#c0b1d6", { w: 700, ls: 0.06 })
  );
})();

// ── 정오에 걷는 그림자 셋 ── 막대와 원
const shadows =
  rect(0, 0, 132, 198, "#e9dcc3") +
  rect(0, 0, 132, 78, "#c65f2d") +
  each(3, (i) => {
    const x = 34 + i * 32;
    const h = [54, 40, 47][i]!;
    return (
      path(`M${x - 5} 150L${x + 5} 150L${x + 47} 198H${x + 24}Z`, "#3b2a25") +
      rect(x - 5, 150 - h, 10, h, ["#26566b", "#e0a332", "#8d2f26"][i]!) +
      circle(x, 143 - h, 7, ["#26566b", "#e0a332", "#8d2f26"][i]!)
    );
  }) +
  lines(12, 27, 16, 18, ["정오에 걷는", "그림자 셋"], "#fbecd2") +
  text(120, 18, 4.2, "희곡", "#fbecd2", { w: 700, ls: 0.06, anchor: "end" });

// ── 고양이 목차 ── 책을 다 차지한 고양이
const cat =
  rect(0, 0, 126, 184, "#e9aaa0") +
  path("M20 184V104C20 84 34 72 52 72L55 56L67 68H79L91 56L94 74C104 82 108 94 108 108V184Z", "#2a2323") +
  oval(65, 91, 4.4, 5, "#f4d35e") +
  oval(85, 91, 4.4, 5, "#f4d35e") +
  oval(66, 91, 1.2, 4.2, "#2a2323") +
  oval(84, 91, 1.2, 4.2, "#2a2323") +
  path("M72.5 98.5H77.5L75 101.4Z", "#e9aaa0") +
  line("M57 99L43 96M57 102L43 103M93 99L107 96M93 102L107 103", "#f3d9d2", 0.5) +
  each(5, (i) => {
    const y = 124 + i * 11;
    const words = ["꼬리", "낮잠", "창가", "상자", "새벽 네 시"][i]!;
    return (
      text(32, y, 5.4, words, "#f3d9d2", { w: 700, ls: 0 }) +
      line(`M${36 + words.length * 5.2} ${y - 1.4}H84`, "#f3d9d2", 0.5, 'stroke-dasharray=".1 2"') +
      text(97, y, 5.4, String([3, 21, 48, 77, 104][i]), "#f3d9d2", { w: 700, ls: 0, anchor: "end" })
    );
  }) +
  text(12, 32, 21, "고양이 목차", "#2a2323", { ls: -0.06 });

// ── 유리로 만든 사투리 ── 겹친 말풍선
const glass = (() => {
  /** 말풍선 셋. tail 은 꼬리가 향하는 쪽 */
  const bubbles = [
    { x: 44, y: 92, rx: 32, ry: 27, tail: -1, tone: "#9cc6dc" },
    { x: 82, y: 116, rx: 30, ry: 25, tail: 1, tone: "#f3aea6" },
    { x: 48, y: 142, rx: 26, ry: 21, tail: -1, tone: "#f2d889" },
  ];
  return (
    rect(0, 0, 122, 188, "#e9e7f1") +
    bubbles
      .map(({ x, y, rx, ry, tail, tone }) =>
        path(
          `M${x - rx} ${y}a${rx} ${ry} 0 1 1 ${rx * 2} 0a${rx} ${ry} 0 1 1 ${-rx * 2} 0Z` +
            (tail > 0
              ? `M${x + rx * 0.76} ${y + ry * 0.6}L${x + rx * 0.86} ${y + ry * 1.42}L${x + rx * 0.2} ${y + ry * 0.9}Z`
              : `M${x - rx * 0.2} ${y + ry * 0.9}L${x - rx * 0.86} ${y + ry * 1.42}L${x - rx * 0.76} ${y + ry * 0.6}Z`),
          tone,
          'fill-opacity=".72"',
        ),
      )
      .join("") +
    bubbles
      .map(({ x, y, rx, ry }) =>
        line(
          `M${x - rx * 0.78} ${y - ry * 0.12}A${rx * 0.8} ${ry * 0.8} 0 0 1 ${x - rx * 0.2} ${y - ry * 0.74}`,
          "#fff",
          1.8,
          'opacity=".85"',
        ),
      )
      .join("") +
    lines(12, 28, 16, 18.5, ["유리로 만든", "사투리"], "#35324e", { serif: true, ls: -0.04 }) +
    text(110, 176, 4.2, "시집", "#35324e", { w: 700, ls: 0.06, anchor: "end" })
  );
})();

// ── 레몬과 망원경 ── 자른 면
const lemon = (() => {
  const [x, y] = [78, 128];
  return (
    rect(0, 0, 134, 204, "#f1d04a") +
    circle(x, y, 63, "#e8b92c") +
    circle(x, y, 58, "#fff6d2") +
    each(10, (i) => {
      const a = i * 36 + 4;
      return path(
        `M${at(x, y, 6, a + 16)}L${at(x, y, 48, a + 3)}Q${at(x, y, 57, a + 16)} ${at(x, y, 48, a + 29)}Z`,
        i % 3 ? "#f6dc6c" : "#f2cf4a",
        'stroke="#f6dc6c" stroke-width="3" stroke-linejoin="round"',
      );
    }) +
    circle(x, y, 15, "#262d49") +
    circle(x, y, 11.4, "#3f5c93") +
    circle(x - 4, y - 4, 3, "#d6e4f5") +
    lines(12, 29, 19, 21, ["레몬과", "망원경"], "#262d49") +
    text(122, 19, 4.2, "과학 산문", "#262d49", { w: 700, ls: 0.04, anchor: "end" })
  );
})();

// ── 빵 굽는 지도 ── 등고선
const breadMap = (() => {
  const ring = (k: number) =>
    `M${66 - 50 * k} ${126 + 6 * k}C${66 - 56 * k} ${126 - 34 * k} ${66 - 26 * k} ${126 - 48 * k} ${66 + 4 * k} ${126 - 44 * k}C${66 + 40 * k} ${126 - 46 * k} ${66 + 60 * k} ${126 - 16 * k} ${66 + 52 * k} ${126 + 14 * k}C${66 + 44 * k} ${126 + 44 * k} ${66 + 8 * k} ${126 + 52 * k} ${66 - 18 * k} ${126 + 46 * k}C${66 - 38 * k} ${126 + 42 * k} ${66 - 48 * k} ${126 + 26 * k} ${66 - 50 * k} ${126 + 6 * k}Z`;
  const tones = ["#a56b3b", "#b87c45", "#c98f54", "#d8a366", "#e5b87c", "#f0cd98"];
  return (
    rect(0, 0, 138, 206, "#8a5530") +
    each(7, (i) => line(`M${i * 23} 0V206`, "#99643c", 0.4)) +
    each(10, (i) => line(`M0 ${i * 23}H138`, "#99643c", 0.4)) +
    tones.map((tone, i) => path(ring(1.12 - i * 0.18), tone)).join("") +
    each(11, (i) => line(ring(1.12 - i * 0.09), "#6d3f21", 0.4)) +
    line("M20 176C42 160 40 146 58 138C72 132 78 122 92 104", "#fbeed6", 1.1, 'stroke-dasharray="2.4 2.4"') +
    circle(20, 176, 2.2, "#fbeed6") +
    path("M92 104c-7 -9 -8 -12 -8 -15a8 8 0 0 1 16 0c0 3 -1 6 -8 15Z", "#c2331f") +
    circle(92, 89, 3, "#fbeed6") +
    lines(13, 31, 19, 21, ["빵 굽는", "지도"], "#fbeed6") +
    text(125, 20, 4.4, "여행기", "#fbeed6", { w: 700, ls: 0.06, anchor: "end" })
  );
})();

// ── 말줄임표 백과 ── 글자와 점
const ellipsis =
  rect(0, 0, 150, 216, "#efeae0") +
  each(3, (i) => circle(27 + i * 48, 128, 19, i === 1 ? "#d13b26" : "#191716")) +
  rect(13, 60, 124, 1.1, "#191716") +
  rect(13, 172, 124, 1.1, "#191716") +
  text(13, 47, 29, "말줄임표", "#191716", { w: 900, ls: -0.06 }) +
  text(13, 197, 21, "백과", "#191716", { w: 900, ls: -0.04 }) +
  text(137, 197, 5, "ㄱ – ㅎ", "#191716", { w: 700, ls: 0.06, anchor: "end" });

const dot = (tone: string) => circle(5, 5, 2.6, tone);

/** 꽂힌 순서. 키와 두께, 밝고 어두운 색이 번갈아 오게 놓았다 */
export const SAMPLES: readonly Sample[] = [
  { title: "돌멩이 합창단", size: [128, 188, 14], color: "#cdb48e", ink: "#33261b", rating: 4, art: stones, mark: oval(5, 5, 3.6, 3, "#b7603f") }, // prettier-ignore
  { title: "체크무늬 섬", size: [128, 188, 21], color: "#27766e", ink: "#f8f1e0", rating: 4, art: gingham, bands: [[8, 1.2, "#f3ead6"], [84, 1.2, "#f3ead6"]] }, // prettier-ignore
  { title: "레몬과 망원경", size: [134, 204, 26], color: "#ecc840", ink: "#262d49", rating: 3, art: lemon, mark: circle(5, 5, 3.6, "#262d49") + circle(5, 5, 2.4, "#5f7fb8") }, // prettier-ignore
  { title: "빵 굽는 지도", size: [138, 206, 23], color: "#8a5530", ink: "#fbeed6", rating: 4, art: breadMap, bands: [[0, 5, "#c98f54"], [92, 8, "#6d3f21"]] }, // prettier-ignore
  { title: "유리로 만든 사투리", size: [122, 188, 10], color: "#d3d2e3", ink: "#35324e", rating: 4, art: glass }, // prettier-ignore
  { title: "창문이 많은 배", size: [148, 218, 40], color: "#a8331f", ink: "#f8e8cc", rating: 5, art: ship, bands: [[88, 1, "#f4cd7c"], [90, 10, "#231a22"]] }, // prettier-ignore
  { title: "정오에 걷는 그림자 셋", size: [132, 198, 16], color: "#c65f2d", ink: "#fbecd2", rating: 3, art: shadows, bands: [[80, 20, "#e9dcc3"]] }, // prettier-ignore
  { title: "단추 세는 밤", size: [120, 180, 9], color: "#26221f", ink: "#f3ead8", rating: 4, art: buttons, bands: [[94, 2, "#e4572e"]] }, // prettier-ignore
  { title: "모과가 익는 속도", size: [130, 200, 19], color: "#d3b53b", ink: "#3c3b14", rating: 5, art: quince, bands: [[0, 3, "#7d8f3b"], [3, 3, "#a3a43a"]] }, // prettier-ignore
  { title: "말줄임표 백과", size: [150, 216, 45], color: "#e7e1d5", ink: "#191716", rating: 4, art: ellipsis, mark: circle(5, 1.6, 1.4, "#191716") + circle(5, 5, 1.4, "#d13b26") + circle(5, 8.4, 1.4, "#191716") }, // prettier-ignore
  { title: "밤 열한 시의 온실", size: [135, 205, 27], color: "#12402f", ink: "#f1f3dc", rating: 5, art: greenhouse, bands: [[91, 0.7, "#d9b85c"], [93, 0.7, "#d9b85c"]] }, // prettier-ignore
  { title: "고양이 목차", size: [126, 184, 13], color: "#e3a096", ink: "#2a2323", rating: 5, art: cat, bands: [[88, 12, "#2a2323"]] }, // prettier-ignore
  { title: "계단참의 고래", size: [140, 210, 32], color: "#1f4a86", ink: "#f4ead8", rating: 4, art: whale, bands: [[84, 16, "#efe5d3"], [84, 4, "#f0836c"]] }, // prettier-ignore
  { title: "소금 기차", size: [132, 200, 20], color: "#e1e3df", ink: "#2c363d", rating: 5, art: salt, bands: [[91, 1.6, "#b9402e"]] }, // prettier-ignore
  { title: "모서리가 둥근 산", size: [120, 186, 12], color: "#e89b4c", ink: "#40140d", rating: 4, art: mountain, bands: [[86, 14, "#8c2f22"]] }, // prettier-ignore
  { title: "달을 접는 순서", size: [128, 196, 17], color: "#23204a", ink: "#fbf2d3", rating: 5, art: moon, mark: circle(5, 5, 3.4, "#efdba3") + path(wedge(5, 5, 3.4, 45, 90), "#23204a") }, // prettier-ignore
  { title: "서랍 속의 등대", size: [140, 210, 29], color: "#dba63b", ink: "#4c2517", rating: 4, art: lighthouse, bands: [[87, 13, "#6e3a22"]] }, // prettier-ignore
  { title: "긴 복도의 식물들", size: [125, 185, 13], color: "#713042", ink: "#fbe5d3", rating: 3, art: corridor, bands: [[92, 1.4, "#e9b796"]] }, // prettier-ignore
  { title: "초록 우산 여섯 개", size: [132, 195, 22], color: "#e6dcc1", ink: "#1e4d37", rating: 5, art: umbrellas, bands: [[0, 6, "#2f6b4c"], [94, 6, "#2f6b4c"]] }, // prettier-ignore
  { title: "물결 사전", size: [150, 220, 47], color: "#0f4c5c", ink: "#ecd193", rating: 4, art: waves, bands: [[6, 0.6, "#d9b466"], [7.6, 0.3, "#d9b466"], [88, 0.3, "#d9b466"], [89.4, 0.6, "#d9b466"]] }, // prettier-ignore
  { title: "귤 상자 천문대", size: [128, 188, 15], color: "#2b3a66", ink: "#fbe9c8", rating: 5, art: tangerines, mark: dot("#f7a53c") }, // prettier-ignore
  { title: "우표 없는 여름", size: [120, 180, 9], color: "#f3ecdc", ink: "#c0392a", rating: 4, art: stamp, bands: [[0, 2.4, "#2f6690"], [97.6, 2.4, "#c9412d"]] }, // prettier-ignore
  { title: "연필 깎는 천문학자", size: [135, 205, 30], color: "#3b3154", ink: "#f7ead0", rating: 4, art: pencil, bands: [[0, 5, "#e9b23c"], [5, 0.8, "#f4dcb4"]] }, // prettier-ignore
  { title: "구름을 개는 법", size: [130, 195, 16], color: "#94bdd0", ink: "#17303f", rating: 5, art: clouds, bands: [[88, 1.6, "#ffffff"], [91, 1.6, "#ffffff"], [94, 1.6, "#ffffff"]] }, // prettier-ignore
];

/** 그리는 자리마다 다른 이름을 붙인 그림. 같은 표지를 여러 번 그려도 그라데이션이 섞이지 않는다 */
export const artOf = ({ art }: Sample, id: string) => art.replaceAll(ID, id);
