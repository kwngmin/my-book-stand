import { expect, test, type Browser, type Page } from "@playwright/test";
import { currentYear } from "./years";

// 다른 사이트의 링크 · 주소창 · 즐겨찾기로 새로 들어올 때만 뜨는 로고 화면(components/entry.ts)
const HOME = "http://127.0.0.1:3113";
const OTHER = "http://other.test/";
const splash = (page: Page) => page.locator("[data-splash-screen]");

interface Seen {
  /** 문서마다, 로고가 떠 있던 처음과 끝(ms) */
  from: number | null;
  to: number | null;
}
/** 로그인한 채로, 문서가 뜰 때마다 로고가 보인 시간을 적어 둔다 */
async function visitor(browser: Browser, options: Parameters<Browser["newContext"]>[0] = {}) {
  const context = await browser.newContext({ locale: "ko-KR", colorScheme: "dark", ...options });
  await context.addCookies([{ name: "mbs-demo-user", value: "demo-me", url: HOME }]);
  const page = await context.newPage();
  await page.route(OTHER, (route) =>
    route.fulfill({ contentType: "text/html", body: `<a href="${HOME}/">책장</a>` }),
  );
  await page.addInitScript(() => {
    const seen: Seen = { from: null, to: null };
    Object.assign(window, { seen });
    const look = () => {
      const shown = document.querySelector("[data-splash-screen]")?.getClientRects().length === 1;
      if (shown) seen.from ??= performance.now();
      else if (seen.from !== null) seen.to ??= performance.now();
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  return page;
}
const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: Seen }).seen);
const ready = (page: Page) => expect(page.getByRole("listbox")).toBeVisible();
/** 이 문서에서는 로고가 뜬 적이 없다 */
const never = async (page: Page) => {
  await ready(page);
  await page.waitForTimeout(300);
  expect((await seen(page)).from).toBeNull();
};
const once = async (page: Page) => {
  await expect.poll(async () => (await seen(page)).to).not.toBeNull();
  const { from, to } = await seen(page);
  return to! - from!;
};

test("주소를 치거나 다른 사이트의 링크로 오면 로고가 한 번 뜨고, 준비가 끝나면 걷힌다", async ({
  browser,
}) => {
  const page = await visitor(browser);
  for (const enter of [
    () => page.goto(`${HOME}/`),
    async () => {
      await page.goto(OTHER);
      await page.getByRole("link").click();
    },
  ]) {
    await enter();
    // / 에서 뜬 로고가 기록부의 문서로 이어진다
    await page.waitForURL(/\/s\//);
    const lasted = await once(page);
    expect(lasted).toBeGreaterThan(0);
    expect(lasted).toBeLessThan(3000);
    await ready(page);
    // 걷힐 때는 메모를 이미 연습해 두었다
    await expect(page.locator("[data-rehearsal]")).toHaveCount(0);
    await expect(splash(page)).toBeHidden();
  }
  await page.context().close();
});

test("새로고침 · 사이트 안의 이동 · 뒤로 가기 · 로그인에서 돌아온 것 · 내 서재와 목록에는 뜨지 않는다", async ({
  browser,
}) => {
  const page = await visitor(browser);
  await page.goto(`${HOME}/`);
  await page.waitForURL(/\/s\//);
  await once(page);
  await page.reload();
  await never(page);
  // 문서를 새로 받는 안쪽 이동
  await page.evaluate(
    (year) => window.location.assign(window.location.pathname + "?year=" + year),
    currentYear - 1,
  );
  await page.waitForURL(new RegExp(`year=${currentYear - 1}`));
  await never(page);
  await page.goto(OTHER);
  await page.goBack();
  await never(page);
  // 로그인 버튼을 눌러 떠났다가 돌아왔다
  await page.evaluate(() => sessionStorage.setItem("signing-in", String(Date.now())));
  const shelf = new URL(page.url()).pathname;
  await page.goto(OTHER);
  await page.goto(HOME + shelf);
  await never(page);
  // 한 번 쓰고 지운다
  await page.goto(OTHER);
  await page.goto(HOME + shelf);
  await once(page);
  for (const view of ["library", "list"]) {
    await page.goto(OTHER);
    await page.goto(`${HOME}${shelf}?view=${view}`);
    await page.waitForTimeout(500);
    expect((await seen(page)).from).toBeNull();
  }
  await page.context().close();
});

test("로그인 버튼을 누르면 떠난 때를 적어 둔다", async ({ page }) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await expect(splash(page)).toHaveCount(0);
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  expect(await page.evaluate(() => Number(sessionStorage.getItem("signing-in")))).toBeGreaterThan(0);
  await ready(page);
});

test("다른 탭에서 돌아와도 뜨지 않고, 떠 있는 채로 떠나면 남지 않는다", async ({ browser }) => {
  const page = await visitor(browser);
  await page.route(/\/_next\/static\/.*\.js/, () => {}); // 준비가 끝나지 않게 한다
  await page.goto(`${HOME}/`, { waitUntil: "commit" });
  await expect(splash(page)).toBeVisible();
  const turn = (state: string) =>
    page.evaluate((state) => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      document.dispatchEvent(new Event("visibilitychange"));
    }, state);
  await turn("hidden");
  await expect(splash(page)).toBeHidden();
  await turn("visible");
  await page.waitForTimeout(200);
  await expect(splash(page)).toBeHidden();
  await page.context().close();
});

test("스크립트나 그림이 오지 않아도 갇히지 않고, 누르면 바로 걷힌다", async ({ browser }) => {
  const page = await visitor(browser);
  await page.route(/\/_next\/static\/.*\.js/, () => {});
  await page.goto(`${HOME}/`, { waitUntil: "commit" });
  expect(await once(page)).toBeLessThan(3200);
  await page.goto(OTHER);
  await page.goto(`${HOME}/`, { waitUntil: "commit" });
  await expect(splash(page)).toBeVisible();
  await page.mouse.click(100, 100);
  await expect(splash(page)).toBeHidden({ timeout: 700 });
  await page.context().close();
});

for (const [name, viewport] of [
  ["휴대폰", { width: 390, height: 844 }],
  ["데스크톱", { width: 1440, height: 900 }],
] as const)
  for (const theme of ["dark", "light"] as const)
    test(`${name} · ${theme}: 로고가 정가운데에 있고 바탕이 화면과 같다. 낭독기에는 들리지 않는다`, async ({
      browser,
    }) => {
      const page = await visitor(browser, { viewport, colorScheme: theme });
      await page.context().addCookies([{ name: "theme", value: theme, url: HOME }]);
      await page.route(/\/_next\/static\/.*\.js/, () => {});
      await page.goto(`${HOME}/`, { waitUntil: "commit" });
      // 스타일이 온 뒤에 스크립트가 돈다
      await expect(page.locator("html[data-splash=on]")).toHaveCount(1);
      const box = (await splash(page).locator("> span").boundingBox())!;
      expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(1);
      expect(Math.abs(box.y + box.height / 2 - viewport.height / 2)).toBeLessThan(1);
      await expect(splash(page)).toHaveAttribute("aria-hidden", "true");
      await expect(splash(page)).toHaveText("MyBookStand");
      const color = await splash(page).evaluate((el) => getComputedStyle(el).backgroundColor);
      expect(color).toBe(theme === "dark" ? "rgb(23, 20, 17)" : "rgb(245, 244, 242)");
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${theme}.png` });
      await page.context().close();
    });
