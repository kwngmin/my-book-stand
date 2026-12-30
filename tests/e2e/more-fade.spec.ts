import { expect, test, type Page } from "@playwright/test";

type Frame = { path: string; list: number; detail: number; text: string; x: number; y: number; row: string };
type Watched = Window & { drawn: Frame[]; uaMoves: boolean };

/** 그리는 프레임마다 두 열의 투명도(보이지 않으면 -1)와 내용의 자리, 목록 첫 줄의 자리를 적는다 */
const watch = (page: Page) =>
  page.addInitScript(() => {
    const win = window as unknown as Watched;
    win.drawn = [];
    win.uaMoves = false;
    Object.defineProperty(PopStateEvent.prototype, "hasUAVisualTransition", { get: () => win.uaMoves });
    const look = () => {
      const panes = [...document.querySelectorAll("main [data-view]")].find(
        (el) => el.getClientRects().length,
      );
      if (panes) {
        const shown = (pane: Element) =>
          [...pane.querySelectorAll<HTMLElement>(":scope > div > div, :scope > p")].find((el) =>
            el.checkVisibility({ visibilityProperty: true }),
          );
        const [list, detail] = [shown(panes.children[0]!), shown(panes.children[1]!)];
        const box = (detail ?? list)?.getBoundingClientRect();
        const row = panes.children[0]!.querySelector("li")?.getBoundingClientRect();
        const opacity = (el?: Element) => (el ? Number(getComputedStyle(el).opacity) : -1);
        win.drawn.push({
          path: location.pathname,
          list: opacity(list),
          detail: opacity(detail),
          text: (detail ?? list)?.textContent?.slice(0, 12) ?? "",
          x: box?.x ?? -1,
          y: box?.y ?? -1,
          row: row ? `${row.x},${row.y}` : "",
        });
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });

const policy = (page: Page) => page.locator('main a[href="/privacy"]').filter({ visible: true }).first();
const rows = (page: Page) => page.locator("main li a").filter({ visible: true });
const back = (page: Page) =>
  page.locator("main").getByRole("link", { name: "더 보기" }).filter({ visible: true });

/** 옮기는 동안의 프레임 */
async function during(page: Page, move: () => Promise<unknown>, path: RegExp) {
  await page.evaluate(() => ((window as unknown as Watched).drawn = []));
  await move();
  await expect(page).toHaveURL(path);
  await page.waitForTimeout(400);
  return page.evaluate(() => (window as unknown as Watched).drawn);
}
const faint = (frames: Frame[], pane: "list" | "detail") =>
  frames.filter((f) => f[pane] >= 0 && f[pane] < 1).length;

test("좁은 화면에서 목록과 내용은 제자리에서 투명도만 바뀌고, 빈 프레임도 남는 투명함도 없다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await watch(page);
  await page.goto("/support");
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(400);
  const first = await page.evaluate(() => (window as unknown as Watched).drawn);
  expect(faint(first, "list")).toBe(0);

  const check = (frames: Frame[], pane: "list" | "detail", fades: boolean) => {
    const other = pane === "list" ? "detail" : "list";
    if (fades) expect(faint(frames, pane)).toBeGreaterThan(1);
    else expect(faint(frames, pane)).toBe(0);
    expect(frames.filter((f) => f.list >= 0 && f.detail >= 0)).toEqual([]);
    expect(frames.filter((f) => Math.max(f.list, f.detail) < 0.05)).toEqual([]);
    expect(faint(frames, other)).toBe(0);
    // 두 열의 상자는 첫 줄의 바깥 여백만큼 다르다. 저마다 제자리인지 본다
    const places = frames.filter((f) => f[pane] >= 0).map((f) => `${f.x},${f.y}`);
    expect([...new Set(places)]).toHaveLength(1);
    expect(frames.at(-1)![pane]).toBe(1);
  };
  for (const [open, path] of [
    [policy, /\/privacy$/],
    [(page: Page) => rows(page).first(), /\/support\/./],
  ] as const) {
    check(await during(page, () => open(page).click(), path), "detail", true);
    check(await during(page, () => back(page).click(), /\/support$/), "list", true);
    check(await during(page, () => page.goBack(), path), "detail", true);
    check(await during(page, () => page.goBack(), /\/support$/), "list", true);
  }

  // 브라우저가 스스로 움직여 보였으면 겹치지 않는다
  await during(page, () => policy(page).click(), /\/privacy$/);
  await page.evaluate(() => ((window as unknown as Watched).uaMoves = true));
  check(await during(page, () => page.goBack(), /\/support$/), "list", false);
  check(await during(page, () => page.goForward(), /\/privacy$/), "detail", false);

  // 다른 화면에 다녀오는 것은 그대로다
  const nav = page.getByRole("navigation", { name: "화면" });
  await nav.getByRole("link", { name: "어워드" }).click();
  await expect(page).toHaveURL(/\/rank/);
  await nav.getByRole("link", { name: "더 보기" }).click();
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(400);
  expect(faint(await page.evaluate(() => (window as unknown as Watched).drawn), "list")).toBe(0);

  // 빠르게 여러 번 눌러도 또렷하게 끝난다
  const quick = await during(
    page,
    async () => {
      for (let i = 0; i < 3; i++) {
        await policy(page).click();
        await back(page).click();
      }
    },
    /\/support$/,
  );
  expect(quick.filter((f) => f.list >= 0 && f.detail >= 0)).toEqual([]);
  expect(quick.at(-1)).toMatchObject({ list: 1, detail: -1 });

  await page.emulateMedia({ reducedMotion: "reduce" });
  check(await during(page, () => policy(page).click(), /\/privacy$/), "detail", false);

  await page.reload();
  await expect(page.locator("article").filter({ visible: true })).toHaveCount(1);
});

test("넓은 화면에서 고르면 옆 열만 제자리에서 나타나고 목록은 움직이지 않는다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await watch(page);
  await page.goto("/support");
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(400);
  for (const [move, path] of [
    [() => rows(page).first().click(), /\/support\/./],
    [() => rows(page).nth(1).click(), /\/support\/./],
    [() => policy(page).click(), /\/privacy$/],
    [() => page.goBack(), /\/support\/./],
  ] as const) {
    const frames = await during(page, move, path);
    expect(faint(frames, "detail")).toBeGreaterThan(1);
    expect(frames.filter((f) => f.detail < 0.05)).toEqual([]);
    expect(faint(frames, "list")).toBe(0);
    expect(new Set(frames.map((f) => f.row)).size).toBe(1);
    expect(frames.at(-1)!.detail).toBe(1);
    // 안내에서 처음 고를 때는 상자가 달라 빼고, 내용끼리는 자리가 같다
    const texts = frames.filter((f) => !f.text.startsWith("공지사항이나"));
    expect(new Set(texts.map((f) => `${f.x},${f.y}`)).size).toBe(1);
  }
});
