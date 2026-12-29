import { expect, test, type Page } from "@playwright/test";

const actAs = (page: Page, user: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
const nav = (page: Page) => page.getByRole("navigation", { name: "화면" });
const language = (page: Page) => page.getByRole("button", { name: "언어 고르기" });
const theme = (page: Page) => page.getByRole("button", { name: "화면모드", exact: true });
const profile = (page: Page) => page.getByRole("button", { name: /프로필 메뉴$/ });
/** 새로 들어오면 로고 화면이 잠깐 덮는다. 걷힌 뒤에 누르고 잰다 */
const open = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page.locator("html")).not.toHaveAttribute("data-splash");
};
const box = async (target: ReturnType<Page["locator"]>) => (await target.boundingBox())!;

test("넓은 화면의 앱바에는 언어 · 화면모드 · 프로필이 차례로 있고, 보이는 원은 40px, 누르는 자리는 48px 이다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-1");
  await open(page, "/support");
  const [a, b, c] = [await box(language(page)), await box(theme(page)), await box(profile(page))];
  expect([a.width, a.height, b.width, b.height]).toEqual([40, 40, 40, 40]);
  // 보이는 것 사이는 모두 8px 이고 가운데가 한 줄이다
  expect([b.x - a.x - 40, c.x - b.x - 40]).toEqual([8, 8]);
  expect(new Set([a, b, c].map(({ y, height }) => y + height / 2)).size).toBe(1);
  await expect(language(page)).toHaveAttribute("title", "언어 고르기");
  await expect(theme(page)).toHaveAttribute("title", "화면모드");
  for (const button of [language(page), theme(page)]) {
    const reach = await button.evaluate((el) => {
      const { x, y } = el.getBoundingClientRect();
      const mine = (px: number, py: number) => document.elementFromPoint(px, py)?.closest("button") === el;
      return [mine(x - 3, y + 20), mine(x + 43, y + 20), mine(x + 20, y - 3), mine(x + 20, y + 43)];
    });
    expect(reach).toEqual([true, true, true, true]);
  }

  // 언어는 버튼 아래의 메뉴로, 화면모드는 저장 버튼이 있는 창으로. 닫으면 누른 버튼으로 돌아온다
  await language(page).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitemradio")).toHaveCount(5);
  await page.waitForTimeout(200);
  expect((await box(menu)).y).toBeGreaterThanOrEqual(a.y + a.height);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(language(page)).toBeFocused();
  await theme(page).click();
  const dialog = page.getByRole("dialog", { name: "화면모드" });
  await expect(dialog.getByRole("button", { name: "저장", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(theme(page)).toBeFocused();
});

test("휴대폰에는 앱바에 두 버튼이 없고, 폭이 바뀌면 열려 있던 것이 닫히거나 제 모양으로 이어진다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-1");
  const wide = { width: 1024, height: 768 };
  const narrow = { width: 390, height: 844 };
  await page.setViewportSize(narrow);
  await open(page, "/support");
  await expect(profile(page)).toBeVisible();
  await expect(language(page)).toBeHidden();
  await expect(theme(page)).toBeHidden();

  await page.setViewportSize(wide);
  await language(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
  // 버튼이 사라진 뒤의 메뉴가 엉뚱한 자리에 비치지 않는다
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    const look = () => {
      const menu = document.querySelector("[role=menu]");
      if (menu?.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && innerWidth < 640)
        if (menu.getBoundingClientRect().left < 20) seen.push(JSON.stringify(menu.getBoundingClientRect()));
      requestAnimationFrame(look);
    };
    look();
  });
  await page.setViewportSize(narrow);
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { seen: string[] }).seen)).toEqual([]);

  // 화면모드의 창은 고르던 것을 지키며 바텀시트가 된다. 닫으면 보이는 버튼이 초점을 받는다
  await page.setViewportSize(wide);
  await theme(page).click();
  await page.getByText("라이트", { exact: true }).click();
  await page.setViewportSize(narrow);
  const sheet = page.getByRole("dialog", { name: "화면모드" });
  await expect(sheet.getByRole("radio", { name: "라이트" })).toBeChecked();
  await expect.poll(async () => Math.round((await box(sheet)).y + (await box(sheet)).height)).toBe(844);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(profile(page)).toBeFocused();
});

for (const [name, role] of [
  ["언어 고르기", "menu"],
  ["화면모드", "dialog"],
] as const)
  test(`스크립트가 붙기 전에 누른 ${name} 버튼도 붙은 뒤에 열린다`, async ({ page }) => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/_next\/static\/.*\.js/, async (route) => {
      await held;
      await route.continue();
    });
    await actAs(page, "demo-reader-1");
    await page.goto("/rank", { waitUntil: "commit" });
    const button = page.getByRole("button", { name, exact: true });
    await expect(button).toBeVisible();
    // 로고 화면이 덮여 있을 수 있으므로 키보드로 누른다
    await button.press("Enter");
    release();
    await expect(page.getByRole(role)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole(role)).toHaveCount(0);
    await expect(button).toBeFocused();
  });

for (const [width, height] of [
  [1440, 900],
  [844, 390],
  [568, 320],
  [390, 844],
] as const)
  test(`${width}×${height} 에서 네 항목은 어느 화면에서나, 책 추가가 없는 사람에게도 같은 자리에 있다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const places = () =>
      nav(page)
        .getByRole("link")
        .evaluateAll((els) => els.map((el) => JSON.stringify(el.getBoundingClientRect())));
    await page.goto("/rank");
    await expect(nav(page)).toBeVisible();
    await expect(page.locator("[data-fab]")).toHaveCount(0);
    const at = await places();
    await actAs(page, "demo-reader-1");
    for (const path of ["/rank", "/support", "/"]) {
      await open(page, path);
      await expect(page.locator("[data-fab]")).toBeVisible();
      expect(await places(), path).toEqual(at);
    }
    // 다섯 가지가 모두 화면 안에 있고 눌린다
    const reachable = await page.locator("[data-fab], nav a").evaluateAll((els) =>
      els.map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2)?.closest("a, button") === el;
      }),
    );
    expect(reachable).toEqual([true, true, true, true, true]);
    // 레일의 네 항목은 위아래의 가운데에 모인다
    if (width >= 540) {
      const [rail, first, last] = [
        await box(nav(page)),
        await box(nav(page).getByRole("link").first()),
        await box(nav(page).getByRole("link").last()),
      ];
      expect(Math.abs(first.y - rail.y - (rail.y + rail.height - last.y - last.height))).toBeLessThan(1);
    }
    // 고른 표시는 누르자마자 옮겨 간다
    await page.route("**/rank**", () => {});
    await nav(page).getByRole("link", { name: "내 서재" }).click();
    await expect(nav(page).locator("[aria-current]")).toHaveText("내 서재");
  });

for (const [width, height] of [
  [390, 844],
  [320, 568],
  [844, 390],
  [768, 700],
] as const)
  test(`${width}×${height} 의 내 서재와 어워드에서 마지막 줄이 떠 있는 책 추가 버튼과 출처 위까지 올라온다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page, "demo-reader-1");
    await page.goto("/");
    await nav(page).getByRole("link", { name: "내 서재" }).click();
    for (const [list, row] of [
      ["[data-library]", "[data-library-book]"],
      ["[data-ranking]", "[data-ranking] li"],
    ] as const) {
      const last = page.locator(row).last();
      await expect(last).toBeVisible();
      await expect
        .poll(async () => {
          await page.locator(list).evaluate((el) => el.scrollTo(0, el.scrollHeight));
          const [end, fab] = [await box(last), await box(page.locator("[data-fab]"))];
          return end.y + end.height <= fab.y;
        })
        .toBe(true);
      await nav(page).getByRole("link", { name: "어워드" }).click();
    }
  });

test("내 서재에서 공지 상세까지 들어갔다 나와도 기록부로 바로 간다", async ({ page }) => {
  await actAs(page, "demo-reader-1");
  await open(page, "/");
  await nav(page).getByRole("link", { name: "더 보기" }).click();
  await page.locator('main a[href^="/support/"]').filter({ visible: true }).first().click();
  await expect(page.locator("article h1")).toBeVisible();
  await nav(page).getByRole("link", { name: "더 보기" }).click();
  await expect(page).toHaveURL(/\/support$/);
  // 공지 상세를 되짚지 않는다
  await page.evaluate(() => {
    const paths: string[] = [];
    Object.assign(window, { paths });
    addEventListener("popstate", () => paths.push(location.pathname));
  });
  await nav(page).getByRole("link", { name: "기록부" }).click();
  await expect(page).toHaveURL(/\/s\//);
  expect(await page.evaluate(() => (window as unknown as { paths: string[] }).paths)).toEqual([]);
});
