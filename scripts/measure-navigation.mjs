// 화면을 옮길 때 스켈레톤이 얼마나 보이는지 잰다. 서버를 먼저 띄운다: pnpm demo:build && pnpm demo:start -p 3112
//   BASE=http://127.0.0.1:3112 node scripts/measure-navigation.mjs
// 예시 서버는 곧바로 답하므로 서버로 가는 요청(화면 · 미리 받기 · API · 서버 동작)을 DELAY(ms) 만큼 늦춘다.
// THROTTLE=4 를 붙이면 CPU 를 늦추고(Chrome 만) 옮기는 동안의 프레임도 잰다. BROWSER=webkit 이면 사파리의 엔진으로 잰다
import { chromium, webkit } from "@playwright/test";

const BASE = process.env.BASE ?? "http://127.0.0.1:3112";
const DELAY = Number(process.env.DELAY ?? 500);
const THROTTLE = Number(process.env.THROTTLE ?? 1);
const REPEAT = Number(process.env.REPEAT ?? 3);
/** 다음 화면으로 가기 전에 머무는 시간. 사람이 화면을 보는 시간이다 */
const REST = Number(process.env.REST ?? 1500);
const SAFARI = process.env.BROWSER === "webkit";

/** 프레임마다 보이는 스켈레톤이 있는지, 새 화면이 다 왔는지 적는다 */
const recorder = () => {
  const state = { on: false };
  window.__nav = state;
  const shown = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const opacity = (el) => {
    let value = 1;
    for (let at = el; at; at = at.parentElement) value *= Number(getComputedStyle(at).opacity);
    return value;
  };
  window.__start = (ready) =>
    Object.assign(state, { on: true, ready, from: 0, last: 0, bones: 0, done: 0, deltas: [] });
  const tick = (now) => {
    if (state.on) {
      state.from ||= now;
      if (state.last) state.deltas.push(now - state.last);
      const marks = [...document.querySelectorAll("[data-skeleton], [data-loading-indicator]")];
      const bones = marks.some((el) => shown(el) && opacity(el) > 0.03);
      if (bones && state.last) state.bones += now - state.last;
      if (!state.done && [...document.querySelectorAll(state.ready)].some(shown))
        state.done = now - state.from;
      state.last = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const READY = {
  기록부: "main [data-book-id]",
  서재: "[data-library-book]",
  어워드: "[data-ranking] [data-rank-book]",
  고객센터: 'main a[href^="/support/"]',
  공지: "main article h1",
};

const tab = (name) => (page) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name }).click();
const back = (page) => page.evaluate(() => window.history.back());
const support = async (page) => {
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await page.waitForTimeout(700); // 시트가 올라오고 손이 가는 시간
  return page.getByRole("link", { name: "고객센터" }).last().click();
};
const notice = (page) => page.locator('main a[href^="/support/"]').filter({ visible: true }).first().click();

/** 한 문서에서 이어서 옮겨 다닌다. [길, 누르는 것, 도착한 화면] */
const TRIPS = [
  [
    "/",
    [
      ["기록부 → 어워드 (처음)", tab("어워드"), "어워드"],
      ["어워드 → 기록부 (다시, 툴바)", tab("기록부"), "기록부"],
      ["기록부 → 내 서재 (처음)", tab("내 서재"), "서재"],
      ["내 서재 → 어워드 (다시)", tab("어워드"), "어워드"],
      ["어워드 → 내 서재 (다시, 툴바)", tab("내 서재"), "서재"],
      ["내 서재 → 고객센터 (처음)", support, "고객센터"],
      ["고객센터 → 공지 (처음)", notice, "공지"],
      ["공지 → 고객센터 (뒤로)", back, "고객센터"],
      ["고객센터 → 공지 (다시)", notice, "공지"],
      ["공지 → 어워드 (다시)", tab("어워드"), "어워드"],
      ["어워드 → 고객센터 (다시)", support, "고객센터"],
      ["고객센터 → 기록부 (다시, 툴바)", tab("기록부"), "기록부"],
      ["기록부 → 고객센터 (뒤로)", back, "고객센터"],
      ["고객센터 → 어워드 (뒤로)", back, "어워드"],
      ["어워드 → 공지 (뒤로)", back, "공지"],
      ["공지 → 내 서재 (다시, 툴바)", tab("내 서재"), "서재"],
    ],
  ],
  [
    "/rank",
    [
      ["어워드로 열고 → 기록부 (처음)", tab("기록부"), "기록부"],
      ["기록부 → 어워드 (뒤로)", back, "어워드"],
    ],
  ],
  ["/support", [["고객센터로 열고 → 내 서재 (처음)", tab("내 서재"), "서재"]]],
];

const browser = SAFARI ? await webkit.launch() : await chromium.launch({ channel: "chrome" });
const rows = new Map();
/** 한 길을 처음부터 끝까지 */
async function travel([start, steps]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
    locale: "ko-KR",
  });
  await context.addCookies([{ name: "mbs-demo-user", value: "demo-reader-14", url: BASE }]);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.addInitScript(recorder);
  const asked = [];
  await page.route("**/*", async (route) => {
    const { rsc, "next-router-prefetch": prefetch, "next-action": action } = route.request().headers();
    const api = route.request().url().includes("/api/");
    if (rsc || action || api) {
      asked.push(prefetch ? "미리" : api ? "API" : action ? "동작" : "화면");
      await new Promise((resolve) => setTimeout(resolve, DELAY));
    }
    await route.continue().catch(() => {});
  });
  await page.goto(BASE + start, { waitUntil: "networkidle" });
  if (THROTTLE > 1 && !SAFARI)
    await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: THROTTLE });
  await page.waitForTimeout(REST);
  for (const [name, press, to] of steps) {
    asked.length = 0;
    await page.evaluate((ready) => window.__start(ready), READY[to]);
    await page.evaluate(() =>
      window.addEventListener("click", () => (window.__nav.from = 0), { capture: true }),
    );
    await press(page);
    await page.waitForFunction(() => window.__nav.done > 0, undefined, { timeout: 10_000 }).catch(() => {});
    await page.waitForTimeout(REST);
    const seen = await page.evaluate(() => {
      window.__nav.on = false;
      const { bones, done, deltas } = window.__nav;
      return { bones, done, slow: deltas.filter((ms) => ms > 34).length, worst: Math.max(...deltas) };
    });
    if (!rows.has(name)) rows.set(name, []);
    rows.get(name).push({ ...seen, asked: asked.join(" ") });
  }
  await context.close();
}
// 프레임을 잴 때만 하나씩 돈다. 스켈레톤만 볼 때는 함께 돌아 빨리 끝낸다
const trips = Array.from({ length: REPEAT }, () => TRIPS).flat();
if (THROTTLE > 1) for (const trip of trips) await travel(trip);
else await Promise.all(trips.map(travel));
await browser.close();

const middle = (list) => Math.round(list.toSorted((a, b) => a - b)[Math.floor(list.length / 2)]);
console.log(`${BASE} · 늦춤 ${DELAY}ms · CPU ${THROTTLE}배 · ${REPEAT}번의 가운데 값`);
for (const [name, runs] of rows)
  console.log(
    [
      name.padEnd(28),
      `내용 ${String(middle(runs.map((r) => r.done))).padStart(5)}ms`,
      `스켈레톤 ${runs.filter((r) => r.bones > 0).length}/${runs.length}번 ${String(middle(runs.map((r) => r.bones))).padStart(4)}ms`,
      `34ms 넘은 프레임 ${middle(runs.map((r) => r.slow))} (가장 긴 것 ${middle(runs.map((r) => r.worst))}ms)`,
      runs[0].asked || "-",
    ].join("  "),
  );
