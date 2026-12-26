// 펼쳐지기 시작한 때부터 선명한 표지(XL)가 다 보일 때까지를 잰다. 서버를 실제 책으로 먼저 띄운다:
//   MBS_DEMO_ISBNS=.local/demo-isbns.json pnpm demo:start -p 3112
//   BASE=http://127.0.0.1:3112 NET=느린4G DEVICE=휴대폰 node scripts/measure-sharpness.mjs
import { chromium } from "@playwright/test";

const BASE = process.env.BASE ?? "http://127.0.0.1:3112";
const DEVICES = {
  휴대폰: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true },
  데스크톱: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 },
};
const NETS = {
  보통: { latency: 30, downloadThroughput: (30e6 / 8) | 0, uploadThroughput: (10e6 / 8) | 0 },
  느린4G: { latency: 150, downloadThroughput: (1.6e6 / 8) | 0, uploadThroughput: (750e3 / 8) | 0 },
};
/** 이 안에 보이면 처음부터 선명했던 것으로 본다(두 프레임) */
const FROM_START_MS = 34;

const recorder = () => {
  const opens = (window.__opens = []);
  let current = null;
  const tick = (now) => {
    const book = document.querySelector("[data-book-id][data-turning][aria-selected=true]");
    const id = book?.dataset.bookId ?? null;
    if (id !== (current?.id ?? null)) {
      current = id ? { id, start: now, sharp: null, open: 0, base: false } : null;
      if (current) opens.push(current);
    }
    if (current && current.sharp === null) {
      const cover = book.querySelector("[data-face=cover]");
      const open = new DOMMatrix(getComputedStyle(cover).transform).a;
      const xl = cover.querySelector('img[src$="/XL"]');
      current.base ||= cover.querySelector('img[src$="/L"]') !== null;
      if (xl?.complete && xl.naturalHeight > 400 && Number(getComputedStyle(xl).opacity) > 0.95)
        Object.assign(current, { sharp: now - current.start, open });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const wait = (page, ms) => page.waitForTimeout(ms);

async function fling(page, distance, steps) {
  const { width, height } = page.viewportSize();
  const y = height * 0.62;
  let x = width / 2 + (distance < 0 ? 140 : -140);
  const send = (type, buttons) =>
    page.cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 });
  await send("mousePressed", 1);
  for (let i = 0; i < steps; i++) {
    x += distance / steps;
    await Promise.all([send("mouseMoved", 1), wait(page, 14)]);
  }
  await send("mouseReleased", 0);
}

const SCENARIOS = {
  "처음 열기": (page) => wait(page, 6000),
  "한 권씩 넘기기": async (page) => {
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("ArrowRight");
      await wait(page, 1500);
    }
  },
  "화살표 연타": async (page) => {
    const next = page.getByRole("button", { name: "다음 책", exact: true });
    const button = (await next.count()) > 0;
    for (let i = 0; i < 12; i++) {
      if (button) await next.click();
      else await page.keyboard.press("ArrowRight");
      await wait(page, 170);
    }
    await wait(page, 3000);
  },
  "밀어서 멀리 가기": async (page) => {
    for (const distance of [-280, -280, -280, 280]) {
      await fling(page, distance, 5);
      await wait(page, 3500);
    }
  },
  "라이브러리에서 열기": async (page) => {
    const library = page.getByRole("button", { name: "라이브러리" });
    if ((await library.count()) === 0) return;
    for (const n of [70, 88, 60, 95]) {
      await library.click();
      const rows = page.locator("[data-library-book]");
      while ((await rows.count()) <= n) {
        await rows.last().scrollIntoViewIfNeeded();
        await wait(page, 50);
      }
      const row = rows.nth(n);
      await row.scrollIntoViewIfNeeded();
      await wait(page, 600);
      await row.click();
      await wait(page, 3000);
    }
  },
};

const browser = await chromium.launch({ channel: "chrome" });
const jobs = Object.entries(DEVICES).flatMap(([device, options]) =>
  Object.entries(NETS).map(([net, conditions]) => ({ device, options, net, conditions })),
);
await Promise.all(
  jobs
    .filter(
      ({ device, net }) =>
        [undefined, device].includes(process.env.DEVICE) && [undefined, net].includes(process.env.NET),
    )
    .map(async ({ device, options, net, conditions }) => {
      const context = await browser.newContext({ ...options, locale: "ko-KR" });
      const page = await context.newPage();
      page.setDefaultTimeout(20_000);
      // 로그인 화면을 거치면 표지가 미리 캐시된다. 예시 계정의 쿠키만 넣고 책장을 처음 연다
      await context.addCookies([{ name: "mbs-demo-user", value: "demo-me", url: BASE }]);
      await page.addInitScript(recorder);
      page.cdp = await context.newCDPSession(page);
      await page.cdp.send("Network.enable");
      await page.cdp.send("Network.emulateNetworkConditions", { offline: false, ...conditions });
      let bytes = 0;
      page.cdp.on("Network.loadingFinished", (e) => (bytes += e.encodedDataLength));
      await page.goto(`${BASE}/s/dem2she2f2`);
      const rows = {};
      for (const [name, run] of Object.entries(SCENARIOS)) {
        await page.getByRole("listbox").waitFor();
        if (name !== "처음 열기") {
          await page.getByRole("listbox").focus();
          await page.evaluate(() => (window.__opens.length = 0));
        }
        const before = bytes;
        await run(page);
        const opens = await page.evaluate(() => window.__opens);
        if (opens.length === 0) continue;
        const times = opens.flatMap((o) => (o.sharp === null ? [] : [o.sharp])).sort((a, b) => a - b);
        rows[name] = {
          펼침: opens.length,
          "처음부터 선명": `${times.filter((t) => t <= FROM_START_MS).length}/${opens.length}`,
          "반쯤 펼쳐지기 전": `${opens.filter((o) => o.sharp !== null && o.open < 0.7).length}/${opens.length}`,
          "선명해지기까지 중앙값": times.length ? `${times[times.length >> 1].toFixed(0)}ms` : "-",
          최대: times.length ? `${times.at(-1).toFixed(0)}ms` : "-",
          "끝내 L": opens.filter((o) => o.sharp === null).length,
          받은KB: Math.round((bytes - before) / 1024),
        };
      }
      console.log(`\n■ ${device} · ${net}`);
      console.table(rows);
      await context.close();
    }),
);
await browser.close();
