// 아이콘(src/components/icon-paths.ts)을 만든다. 아이콘을 더하거나 굵기를 바꿀 때만 쓴다: node scripts/build-icons.mjs
// Material Symbols Rounded, 24px. 받은 path 를 그대로 옮긴다.
import { writeFileSync } from "node:fs";

/** 아이콘 바로 뒤의 배경에 따른 굵기(wght 축 100~700, 기본 400). 밝은 선은 번져 굵어 보이므로 어두운 배경에서는 한 단계 얇게 한다 */
const WEIGHT = { dark: 300, light: 400 };

const SOURCE = "https://raw.githubusercontent.com/google/material-design-icons/master/symbols/web";

/** 이름: 필요한 모양. fill 은 채운 모양도 쓰는 것. 다크와 라이트가 있어 굵기는 모두 두 벌이다 */
const ICONS = {
  account_circle: {},
  add_2: {},
  arrow_back: {},
  arrow_drop_down: {},
  award_star: { fill: true },
  cancel: { fill: true },
  chat: {},
  check: {},
  chevron_left: {},
  chevron_right: {},
  close: {},
  contrast: {},
  delete: {},
  download: {},
  group: { fill: true },
  keyboard_arrow_down: {},
  keyboard_arrow_up: {},
  language: {},
  list_arrow: {},
  login: {},
  logout: {},
  menu: {},
  newsstand: { fill: true },
  search: {},
  shelves: { fill: true },
  star: { fill: true },
  support_agent: {},
  tune: {},
};

async function pathOf(name, weight, fill) {
  // 기본값인 축은 파일 이름에 적히지 않는다
  const axes = `${weight === 400 ? "" : `wght${weight}`}${fill ? "fill1" : ""}`;
  const file = `${name}${axes && `_${axes}`}_24px.svg`;
  const response = await fetch(`${SOURCE}/${name}/materialsymbolsrounded/${file}`);
  if (!response.ok) throw new Error(`${file}: ${response.status}`);
  const [, path] = /viewBox="0 -960 960 960"[^>]*><path d="([^"]+)"\/><\/svg>/.exec(await response.text());
  return path;
}

const entries = await Promise.all(
  Object.entries(ICONS).map(async ([name, { fill }]) => {
    const shapes = await Promise.all(
      ["dark", "light"].map(async (ground) => {
        const [outline, filled] = await Promise.all([
          pathOf(name, WEIGHT[ground], false),
          fill && pathOf(name, WEIGHT[ground], true),
        ]);
        return `  ${ground}: {\n    outline:\n      "${outline}",\n${filled ? `    filled:\n      "${filled}",\n` : ""}  },\n`;
      }),
    );
    return `export const ${name === "delete" ? "delete_" : name} = {\n${shapes.join("")}};\n`;
  }),
);

writeFileSync(
  new URL("../src/components/icon-paths.ts", import.meta.url),
  `/**
 * scripts/build-icons.mjs 가 만든다. 손으로 고치지 않는다.
 * Material Symbols Rounded(24px). 어두운 배경에는 굵기 ${WEIGHT.dark}, 밝은 배경에는 ${WEIGHT.light}.
 * Copyright Google LLC. Apache License 2.0 — https://github.com/google/material-design-icons
 */
${entries.join("")}`,
);
