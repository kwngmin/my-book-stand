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
  await page.waitForTimeout(600);
  return page.evaluate(() => (window as unknown as Watched).drawn);
}
const faint = (frames: Frame[], pane: "list" | "detail") =>
  frames.filter((f) => f[pane] >= 0 && f[pane] < 1).length;
const drawn = (page: Page) => page.evaluate(() => (window as unknown as Watched).drawn);

/** 앞의 것이 다 사라진 뒤에 새것이 나타난다. held 가 아니면 앞의 것은 바로 비고 나타나기만 한다 */
function through(frames: Frame[], pane: (f: Frame) => number, held = true) {
  const last = frames.at(-1)!.text;
  const swap = frames.findIndex((f) => f.text === last);
  const [old, fresh] = [frames.slice(0, swap).map(pane), frames.slice(swap).map(pane)];
  if (held) {
    expect(old.filter((o) => o > 0 && o < 1).length).toBeGreaterThan(2);
    expect(old).toEqual([...old].sort((a, b) => b - a));
    expect(old.at(-1)).toBeLessThan(0.02);
  } else expect(old.filter((o) => o < 1)).toEqual([]);
  expect(fresh[0]).toBeLessThan(0.2);
  expect(fresh.filter((o) => o > 0 && o < 1).length).toBeGreaterThan(4);
  expect(fresh).toEqual([...fresh].sort((a, b) => a - b));
  expect(fresh.at(-1)).toBe(1);
}
const either = (f: Frame) => Math.max(f.list, f.detail);

test("좁은 화면에서 앞의 것이 다 사라진 뒤에 새것이 제자리에서 나타나고, 겹치거나 투명하게 남지 않는다", async ({
  page,
}) => {
  test.setTimeout(40_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await watch(page);
  await page.goto("/support");
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(400);
  expect(faint(await drawn(page), "list")).toBe(0);

  const check = (frames: Frame[], pane: "list" | "detail", how: "through" | "appear" | "none") => {
    if (how === "none") expect(faint(frames, "list") + faint(frames, "detail")).toBe(0);
    else through(frames, either, how === "through");
    expect(frames.filter((f) => f.list >= 0 && f.detail >= 0)).toEqual([]);
    // 두 열의 상자는 첫 줄의 바깥 여백만큼 다르다. 저마다 제자리인지 본다
    const places = frames.filter((f) => f[pane] >= 0).map((f) => `${f.x},${f.y}`);
    expect([...new Set(places)]).toHaveLength(1);
    expect(frames.at(-1)![pane]).toBe(1);
  };
  for (const [open, path] of [
    [policy, /\/privacy$/],
    [(page: Page) => rows(page).first(), /\/support\/./],
  ] as const) {
    check(await during(page, () => open(page).click(), path), "detail", "through");
    await expect(page.getByRole("button", { name: "닫기" })).toHaveCount(0);
    check(await during(page, () => back(page).click(), /\/support$/), "list", "through");
    check(await during(page, () => page.goBack(), path), "detail", "appear");
    check(await during(page, () => page.goBack(), /\/support$/), "list", "appear");
  }

  // 브라우저가 스스로 움직여 보였으면 겹치지 않는다
  await during(page, () => policy(page).click(), /\/privacy$/);
  await page.evaluate(() => ((window as unknown as Watched).uaMoves = true));
  check(await during(page, () => page.goBack(), /\/support$/), "list", "none");
  check(await during(page, () => page.goForward(), /\/privacy$/), "detail", "none");

  // 다른 화면에 다녀오는 것은 그대로다
  const nav = page.getByRole("navigation", { name: "화면" });
  await nav.getByRole("link", { name: "어워드" }).click();
  await expect(page).toHaveURL(/\/awards/);
  await nav.getByRole("link", { name: "더 보기" }).click();
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(400);
  expect(faint(await drawn(page), "list")).toBe(0);

  // 사라지는 도중에 다른 화면으로 떠나면 그쪽으로 가고, 돌아와도 또렷하다
  const press = (first: string, second: string) =>
    page.evaluate(
      async ([first, second]) => {
        const link = (selector: string) =>
          [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.checkVisibility())!;
        link(first!).click();
        await new Promise((done) => setTimeout(done, 50));
        link(second!).click();
      },
      [first, second],
    );
  await press("main li a", 'nav a[href^="/awards"]');
  await page.waitForTimeout(600);
  await expect(page).toHaveURL(/\/awards/);
  await nav.getByRole("link", { name: "더 보기" }).click();
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(400);
  expect((await drawn(page)).at(-1)).toMatchObject({ path: "/support", list: 1, detail: -1 });

  // 연달아 누르면 마지막 것이 보인다
  const twice = await during(page, () => press("main li a", 'main a[href="/privacy"]'), /\/privacy$/);
  check(twice, "detail", "through");
  expect(twice.some((f) => /^\/support\/./.test(f.path))).toBe(false);
  await during(page, () => back(page).click(), /\/support$/);

  // 사라지는 도중에 뒤로 가도 또렷하다
  await page.evaluate(() => ((window as unknown as Watched).uaMoves = false));
  const returned = await during(
    page,
    () =>
      page.evaluate(async () => {
        [...document.querySelectorAll<HTMLElement>("main li a")].find((el) => el.checkVisibility())!.click();
        await new Promise((done) => setTimeout(done, 50));
        history.back();
      }),
    /\/privacy$/,
  );
  expect(returned.at(-1)).toMatchObject({ list: -1, detail: 1 });
  await during(page, () => back(page).click(), /\/support$/);

  await page.emulateMedia({ reducedMotion: "reduce" });
  check(await during(page, () => policy(page).click(), /\/privacy$/), "detail", "none");

  await page.reload();
  await expect(page.locator("article").filter({ visible: true })).toHaveCount(1);
});

test("넓은 화면에서 고르거나 닫으면 옆 열만 사라졌다 나타나고 목록은 움직이지 않는다", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await watch(page);
  await page.goto("/support");
  await expect(rows(page)).toHaveCount(2);
  await page.waitForTimeout(400);
  const close = page.getByRole("button", { name: "닫기" }).filter({ visible: true });
  await expect(close).toHaveCount(0);
  const selected = page.locator("main [data-selected]").filter({ visible: true });
  for (const [move, path, held] of [
    [() => rows(page).first().click(), /\/support\/./, true],
    [() => rows(page).nth(1).click(), /\/support\/./, true],
    [() => policy(page).click(), /\/privacy$/, true],
    [() => page.goBack(), /\/support\/./, false],
    [() => close.click(), /\/support$/, true],
  ] as const) {
    const frames = await during(page, move, path);
    through(frames, (f) => f.detail, held);
    expect(faint(frames, "list")).toBe(0);
    expect(new Set(frames.map((f) => f.row)).size).toBe(1);
  }
  await expect(selected).toHaveCount(0);
  await expect(close).toHaveCount(0);

  // 새 탭으로 여는 것은 그대로다
  const [tab] = await Promise.all([
    context.waitForEvent("page"),
    rows(page)
      .first()
      .click({ modifiers: ["ControlOrMeta"] }),
  ]);
  await tab.close();
  await expect(page).toHaveURL(/\/support$/);

  // 다른 것을 눌렀다가 보던 것을 다시 누르면 보던 것이 남는다
  await during(page, () => rows(page).first().click(), /\/support\/./);
  const here = page.url();
  await rows(page).nth(1).click();
  await rows(page).first().click();
  await page.waitForTimeout(600);
  expect(page.url()).toBe(here);
  expect((await drawn(page)).at(-1)!.detail).toBe(1);
  await expect(selected).toHaveAttribute("href", new URL(here).pathname);
});

test("닫기 버튼은 긴 글을 내려도 제자리이고 글과 겹치지 않으며, 닫으면 초점이 보던 줄로 간다", async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [840, 560],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/privacy");
    const close = page.getByRole("button", { name: "닫기" }).filter({ visible: true });
    const at = (await close.boundingBox())!;
    expect([at.width, at.height]).toEqual([48, 48]);
    const article = page.locator("article").filter({ visible: true });
    const text = (await article.boundingBox())!;
    expect(text.x + text.width).toBeLessThanOrEqual(at.x);
    const list = page.locator("main [data-view] > div").first().locator("> div");
    const top = await list.evaluate((el) => (el.scrollTop = 20) && el.scrollTop);
    await article.evaluate((el) => (el.parentElement!.parentElement!.scrollTop = 900));
    expect(await close.boundingBox()).toEqual(at);
    await close.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/support$/);
    await expect(page.getByText("공지사항이나 개인정보처리방침을 선택해 주세요.")).toBeVisible();
    await expect(policy(page)).toBeFocused();
    await expect(close).toHaveCount(0);
    expect(await list.evaluate((el) => el.scrollTop)).toBe(top);
  }
});
