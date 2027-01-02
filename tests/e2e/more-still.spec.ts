import { expect, test, type Page } from "@playwright/test";

/** 페이지와, 더 보기에서 보이는 열이 끝에서 어떻게 하는지 */
const edges = (page: Page) =>
  page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const pane = [...document.querySelectorAll("main [data-view] > div > div")].find((el) =>
      el.checkVisibility({ visibilityProperty: true }),
    );
    return {
      page: [root.overscrollBehaviorX, root.overscrollBehaviorY],
      pane: pane && getComputedStyle(pane).overscrollBehaviorY,
      spills: pane && pane.scrollHeight > pane.clientHeight,
    };
  });

test("더 보기에 딸린 화면에서만 페이지가 위아래로 당겨지지 않고, 떠나면 남지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .context()
    .addCookies([{ name: "mbs-demo-user", value: "demo-reader-1", url: "http://127.0.0.1:3113" }]);
  const nav = page.getByRole("navigation", { name: "화면" });
  const free = { page: ["auto", "auto"] };
  // 짧은 목록을 일부러 넘치게 하지 않는다. 긴 글은 안쪽에서 스크롤되고 끝에서 페이지로 넘어가지 않는다
  const short = { page: ["auto", "none"], pane: "contain", spills: false };
  const long = { ...short, spills: true };
  const main = page.locator("main");

  await page.goto("/awards");
  await expect(main.locator("ol").first()).toBeVisible();
  await expect.poll(() => edges(page)).toMatchObject(free);

  await nav.getByRole("link", { name: "더 보기" }).click();
  await expect(main.locator("li a").filter({ visible: true })).toHaveCount(2);
  await expect.poll(() => edges(page)).toEqual(short);

  await main.locator("li a").filter({ visible: true }).first().click();
  await expect(page).toHaveURL(/\/support\/./);
  await expect.poll(() => edges(page)).toEqual(short);

  await main.getByRole("link", { name: "더 보기" }).filter({ visible: true }).click();
  await main.locator('a[href="/privacy"]').filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect.poll(() => edges(page)).toEqual(long);

  for (const [name, url] of [
    ["독서기록부", /\/s\/[^?]*$/],
    ["내 서재", /view=library/],
    ["어워드", /\/awards/],
  ] as const) {
    await nav.getByRole("link", { name }).click();
    await expect(page).toHaveURL(url);
    await expect.poll(() => edges(page)).toMatchObject(free);
    await page.goto("/privacy");
    await expect.poll(() => edges(page)).toEqual(long);
  }

  // 뒤로 가서 떠나고, 앞으로 와도 같다
  await page.goto("/awards");
  await nav.getByRole("link", { name: "더 보기" }).click();
  await expect.poll(() => edges(page)).toEqual(short);
  await page.goBack();
  await expect(page).toHaveURL(/\/awards/);
  await expect.poll(() => edges(page)).toMatchObject(free);
  await page.goForward();
  await expect.poll(() => edges(page)).toEqual(short);
});
