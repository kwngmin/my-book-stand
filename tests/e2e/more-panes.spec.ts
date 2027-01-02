import { expect, test, type Page } from "@playwright/test";

type Seen = { frames: number; both: string[] };
type Watched = Window & { seen: Seen };

/** 그리는 프레임마다 목록과 상세 가운데 화면 안에 보이는 것을 적는다 */
const watch = (page: Page) =>
  page.addInitScript(() => {
    const seen: Seen = ((window as unknown as Watched).seen = { frames: 0, both: [] });
    const look = () => {
      const panes = [...document.querySelectorAll("main [data-view]")].find(
        (el) => el.getClientRects().length,
      );
      if (panes) {
        const frame = panes.getBoundingClientRect();
        const shown = (pane: Element) =>
          [...pane.querySelectorAll("a, h1, h2, p, ul, li, time, article, article *")].filter((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.width > 1 &&
              box.right > frame.left &&
              box.left < frame.right &&
              el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
            );
          });
        const list = shown(panes.children[0]!);
        const detail = shown(panes.children[1]!);
        seen.frames++;
        if (list.length && detail.length) seen.both.push(`${location.pathname} ${list[0]!.textContent}`);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });

const policy = (page: Page) => page.locator('main a[href="/privacy"]').filter({ visible: true }).first();
const rows = (page: Page) => page.locator("main li a").filter({ visible: true });
const back = (page: Page) =>
  page.locator("main").getByRole("link", { name: "더 보기" }).filter({ visible: true });
const article = (page: Page) => page.locator("article").filter({ visible: true });

/** 옮긴 뒤의 전환까지 지켜본다 */
const settle = (page: Page) => page.waitForTimeout(350);

for (const [width, height] of [
  [390, 844],
  [844, 390],
] as const) {
  test(`한 화면씩 보일 때 목록과 상세는 한 프레임도 함께 보이지 않는다 (${width}×${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await watch(page);
    await page.goto("/support");
    await expect(rows(page)).toHaveCount(2);

    for (const [open, path] of [
      [policy, /\/privacy$/],
      [(page: Page) => rows(page).first(), /\/support\/./],
    ] as const) {
      await open(page).click();
      await expect(page).toHaveURL(path);
      await expect(article(page)).toHaveCount(1);
      await settle(page);
      await back(page).click();
      await expect(rows(page)).toHaveCount(2);
      await settle(page);
      await page.goBack();
      await expect(article(page)).toHaveCount(1);
      await settle(page);
      await page.goBack();
      await expect(rows(page)).toHaveCount(2);
      await settle(page);
    }

    // 다른 탭에 다녀와도 같다
    await policy(page).click();
    await expect(article(page)).toHaveCount(1);
    const nav = page.getByRole("navigation", { name: "화면" });
    await nav.getByRole("link", { name: "어워드" }).click();
    await expect(page).toHaveURL(/\/awards/);
    await page.goBack();
    await expect(article(page)).toHaveCount(1);
    await settle(page);

    const seen = await page.evaluate(() => (window as unknown as Watched).seen);
    expect(seen.frames).toBeGreaterThan(50);
    expect(seen.both).toEqual([]);
  });
}
