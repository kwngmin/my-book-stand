import { expect, test, type Page } from "@playwright/test";

const actAs = (page: Page, user: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
const nav = (page: Page) => page.getByRole("navigation", { name: "화면" });
const menu = (page: Page) => nav(page).getByRole("button", { name: "메뉴", exact: true });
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
  test(`${width}×${height} 에서 네 항목은 어느 화면에서나 같은 자리에 있고, 책 추가는 레일이 있으면 그 안에 있다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    const places = () =>
      nav(page)
        .getByRole("link")
        .evaluateAll((els) => els.map((el) => JSON.stringify(el.getBoundingClientRect())));
    const rail = width >= 540;
    const low = height < 360;
    const gapUnderMenu = async () => {
      const button = await box(menu(page));
      return (await box(nav(page).getByRole("link").first())).y - button.y - button.height;
    };
    // 책 추가가 없는 사람의 레일에는 빈자리를 남기지 않는다
    await page.goto("/rank");
    await expect(nav(page)).toBeVisible();
    await expect(page.locator("[data-fab]")).toHaveCount(0);
    if (rail) expect(await gapUnderMenu()).toBe(40);
    await actAs(page, "demo-reader-1");
    await open(page, "/rank");
    await expect(page.locator("[data-fab]")).toBeVisible();
    const at = await places();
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
    // 레일의 메뉴 버튼은 앱바와 한 줄에 있고, 네 항목은 그 아래에 위쪽부터 선다. 휴대폰의 막대에는 메뉴 버튼이 없다
    if (width >= 540) {
      const [button, bar, first, fab, icon] = [
        await box(menu(page)),
        await box(page.locator("header")),
        await box(nav(page).getByRole("link").first()),
        await box(nav(page).locator("[data-fab]")),
        await box(nav(page).locator("a svg").first()),
      ];
      expect([button.width, button.height]).toEqual([48, 48]);
      expect(button.y + 24).toBe(bar.y + bar.height / 2);
      expect(button.x + 24).toBe(icon.x + 12);
      expect([fab.width, fab.height]).toEqual(low ? [48, 48] : [56, 56]);
      expect(fab.x + fab.width / 2).toBe(icon.x + 12);
      expect(fab.y - button.y - 48).toBe(height <= 480 ? 4 : 8);
      expect(first.y - fab.y - fab.height).toBe(low ? 12 : height <= 480 ? 16 : 40);
    } else await expect(menu(page)).toBeHidden();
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
  test(`${width}×${height} 의 내 서재와 어워드에서 마지막 줄이 출처와 떠 있는 책 추가 버튼 위까지 올라온다`, async ({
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
          // 레일이 있으면 책 추가는 그 안에 있어 본문을 가리지 않는다
          const over = page.locator(width < 540 ? "[data-fab]" : "footer p");
          const [end, top] = [await box(last), await box(over)];
          return end.y + end.height <= top.y;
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
  await expect(page.locator("article h1").filter({ visible: true })).toBeVisible();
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

/** 레일의 움직임이 멎을 때까지 */
const still = (page: Page) =>
  expect
    .poll(() => page.evaluate(() => document.querySelector("[data-part=sheet]")!.getAnimations().length))
    .toBe(0);
const wideRail = (page: Page) => expect(nav(page)).toHaveAttribute("data-wide", "");
const narrowRail = (page: Page) => expect(nav(page)).not.toHaveAttribute("data-wide", "");

for (const [width, height] of [
  [768, 1024],
  [844, 390],
  [667, 375],
] as const)
  test(`${width}×${height} 의 레일은 내용 위에 겹쳐 펼쳐지고, 바깥 · Esc · 항목 고르기로 닫힌다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page, "demo-reader-1");
    await open(page, "/");
    const [logo, icon] = [page.locator("header a"), nav(page).locator("a svg").first()];
    const [before, iconBefore] = [await box(logo), await box(icon)];
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await menu(page).click();
    await expect(menu(page)).toHaveAttribute("aria-expanded", "true");
    await wideRail(page);
    await still(page);
    expect((await box(nav(page))).width).toBe(220);
    expect(await box(logo)).toEqual(before);
    // 아이콘은 옆으로 움직이지 않고 글자가 그 오른쪽에 온다
    expect((await box(icon)).x).toBe(iconBefore.x);
    const label = await box(nav(page).locator("[data-part=label]").first());
    expect(label.x).toBe(iconBefore.x + 32);
    // 책 추가는 레일 안에서 이름이 붙은 넓은 버튼이 되고, 아이콘의 왼쪽 끝은 항목과 같다
    const add = nav(page).getByRole("button", { name: "책 추가", exact: true });
    await expect(add).toContainText("책 추가");
    const [wideAdd, plus] = [await box(add), await box(add.locator("svg"))];
    expect(wideAdd.width).toBeGreaterThan(100);
    expect(plus.x).toBe(iconBefore.x);
    for (const link of await nav(page).getByRole("link").all()) {
      const { y, height: tall } = await box(link);
      expect(y + tall).toBeLessThanOrEqual(height);
      // 폭 전체가 눌린다
      expect(
        await link.evaluate((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return document.elementFromPoint(x + width - 4, y + height / 2)?.closest("a") === el;
        }),
      ).toBe(true);
    }
    // 바깥을 누르면 닫히고, 가려진 것은 눌리지 않으며, 초점은 버튼에 남는다
    await page.mouse.click(width - 40, height - 60);
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(menu(page)).toBeFocused();
    await still(page);
    await narrowRail(page);
    // 키보드로 열고 Esc 로 닫는다
    await page.keyboard.press("Enter");
    await wideRail(page);
    await page.keyboard.press("Tab");
    await expect(add).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(nav(page).getByRole("link").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await still(page);
    await narrowRail(page);
    await expect(nav(page).getByRole("link").first()).toBeFocused();
    // 책 추가를 누르면 레일이 닫히며 창이 열리고, 닫으면 그 버튼으로 돌아온다
    await menu(page).click();
    await add.click();
    const adding = page.getByRole("dialog");
    await expect(adding.getByRole("searchbox")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(adding).toHaveCount(0);
    await narrowRail(page);
    await expect(add).toBeFocused();
    // 항목을 고르면 닫히며 옮겨 간다
    await menu(page).click();
    await nav(page).getByRole("link", { name: "어워드" }).click();
    await expect(page).toHaveURL(/\/rank$/);
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await still(page);
    await narrowRail(page);
  });

test("1440×900 의 레일은 내용을 옆으로 밀고, 화면을 옮겨도 그대로이고, 새로 열면 접혀 있다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await actAs(page, "demo-reader-1");
  await open(page, "/");
  const cover = page.locator('[aria-selected="true"]').first();
  const logo = page.locator("header a");
  await page.waitForTimeout(600);
  const [book, at, fab] = [await box(cover), await box(logo), await box(page.locator("[data-fab]"))];
  expect([fab.width, fab.height]).toEqual([56, 56]);
  await menu(page).click();
  await wideRail(page);
  await still(page);
  // 책은 크기 그대로 반만큼, 로고는 폭만큼 밀리고, 책 추가는 그 자리에서 옆으로 넓어진다
  expect(await box(cover)).toEqual({ ...book, x: book.x + 62 });
  expect(await box(logo)).toEqual({ ...at, x: at.x + 124 });
  const wideFab = await box(page.locator("[data-fab]"));
  expect([wideFab.x, wideFab.y, wideFab.height]).toEqual([fab.x, fab.y, 56]);
  expect(wideFab.width).toBeGreaterThan(100);
  await page.keyboard.press("Escape");
  await page.mouse.click(900, 100);
  await nav(page).getByRole("link", { name: "내 서재" }).click();
  await expect(page.locator("[data-library-book]").first()).toBeVisible();
  await expect(menu(page)).toHaveAttribute("aria-expanded", "true");
  await nav(page).getByRole("link", { name: "더 보기" }).click();
  await expect(page).toHaveURL(/\/support$/);
  await expect(menu(page)).toHaveAttribute("aria-expanded", "true");
  // 빠르게 여러 번 눌러도 마지막 상태로 멎는다
  for (let i = 0; i < 5; i++) await menu(page).click({ delay: 0 });
  await still(page);
  await narrowRail(page);
  expect((await box(logo)).x).toBe(at.x);
  await menu(page).click();
  await still(page);
  expect(
    await page.evaluate(() =>
      [document.cookie, ...Object.keys(localStorage), ...Object.keys(sessionStorage)].join(),
    ),
  ).not.toMatch(/rail|nav|menu/i);
  // 좁아지면 접힌다
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
  await page.setViewportSize({ width: 1440, height: 900 });
  await menu(page).click();
  await page.reload();
  await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
});

for (const [width, columns] of [
  [768, 2],
  [1024, 2],
  [1200, 3],
  [1440, 3],
  [1920, 4],
  [2560, 4],
  [3840, 4],
] as const)
  test(`폭 ${width} 의 내 서재는 전체 폭에 ${columns}열로 서고, 레일을 펴도 열 수 · 폭 · 글의 줄이 그대로다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await actAs(page, "demo-reader-1");
    await open(page, "/");
    await nav(page).getByRole("link", { name: "내 서재" }).click();
    await expect(page.locator("[data-library-book]").first()).toBeVisible();
    const look = () =>
      page.locator("[data-library-book]").evaluateAll((els) => {
        const boxes = els.slice(0, 20).map((el) => el.getBoundingClientRect());
        return {
          lefts: [...new Set(boxes.map(({ x }) => Math.round(x)))],
          sizes: boxes.map((box) => [Math.round(box.width), Math.round(box.height)].join()),
        };
      });
    const before = await look();
    expect(before.lefts).toHaveLength(columns);
    // 첫 열은 제목 · 로고와 한 선이다
    expect(before.lefts[0]).toBe(112);
    await menu(page).click();
    await still(page);
    const after = await look();
    expect(after.lefts).toHaveLength(columns);
    expect(after.sizes).toEqual(before.sizes);
    expect(after.lefts[0]).toBe(width >= 1200 ? 236 : 112);
  });

test("레일은 1199px 까지는 겹쳐 뜨고 1200px 부터는 내용을 민다. 펼친 채 그 사이를 오가도 남는 자리가 없다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-1");
  await page.setViewportSize({ width: 1200, height: 800 });
  await open(page, "/rank");
  const left = async () => (await box(page.locator("header a"))).x;
  const closed = await left();
  await menu(page).click();
  await still(page);
  expect(await left()).toBe(closed + 124);
  await page.setViewportSize({ width: 1199, height: 800 });
  await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
  await narrowRail(page);
  await expect.poll(left).toBe(closed);
  await menu(page).click();
  await wideRail(page);
  await still(page);
  expect(await left()).toBe(closed);
  await page.setViewportSize({ width: 1200, height: 800 });
  await still(page);
  // 어느 쪽이든 내용은 레일의 오른쪽에서 시작한다
  const rail = await box(nav(page));
  await expect.poll(left).toBe(rail.x + rail.width + 16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("동작 줄이기에서는 레일과 위쪽 줄이 움직임 없이 바뀐다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 768, height: 500 });
  await actAs(page, "demo-reader-1");
  await open(page, "/rank");
  await menu(page).click();
  expect(await page.evaluate(() => document.querySelector("[data-part=sheet]")!.getAnimations().length)).toBe(
    0,
  );
  await wideRail(page);
  await page.keyboard.press("Escape");
  await narrowRail(page);
  await expect(page.locator("main [data-bar]")).toHaveCSS("transition-property", "none");
});

for (const [width, height] of [
  [390, 844],
  [844, 390],
  [768, 600],
] as const)
  test(`${width}×${height} 의 내 서재와 어워드에서 위쪽 줄은 내려가면 숨고 올라가면 나온다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page, "demo-reader-1");
    await open(page, "/");
    const main = page.locator("main:visible");
    const by = async (list: string, ...steps: number[]) => {
      for (const step of steps) {
        await page
          .locator(list)
          .evaluate((el, step) => el.scrollBy({ top: step, behavior: "instant" }), step);
        await page.waitForTimeout(40);
      }
    };
    const shown = () => expect(main).not.toHaveAttribute("data-tucked", "");
    const hidden = () => expect(main).toHaveAttribute("data-tucked", "");
    for (const [name, list, held] of [
      ["내 서재", "[data-library]", "정렬하기"],
      ["어워드", "[data-ranking]", /연도 고르기$/],
    ] as const) {
      await nav(page).getByRole("link", { name }).click();
      const scroller = page.locator(list);
      await expect(scroller.locator("li").first()).toBeVisible();
      const inner = () => scroller.evaluate((el) => el.scrollHeight);
      const tall = await inner();
      await by(list, 1, 30);
      await shown(); // 줄의 높이만큼은 늘 보인다
      await by(list, 100, 30);
      await hidden();
      // 앱바 위로 비치지 않고 앱바는 그대로다
      const bar = page.locator("main:visible [data-bar]").first();
      await expect
        .poll(async () => (await box(bar)).y + (await box(bar)).height)
        .toBeLessThanOrEqual((await box(page.locator("main:visible"))).y);
      await expect(page.locator("header")).toBeInViewport();
      // 처음 보이는 줄의 높이가 예상과 달라 바뀌는 몇 px 뿐이다
      expect(Math.abs((await inner()) - tall)).toBeLessThan(6);
      await by(list, -4, 4, -4); // 떨림
      await hidden();
      await by(list, -20);
      await shown();
      await by(list, 6, -6, 6);
      await shown();
      // 창의 높이가 바뀌어 끌려 온 것(주소 막대)에는 움직이지 않는다
      await by(list, 40);
      await hidden();
      await page.locator(list).evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
      await page.setViewportSize({ width, height: height + 60 });
      await page.waitForTimeout(100);
      await hidden();
      await page.setViewportSize({ width, height });
      // 다른 화면에 다녀오면 보던 자리에서 보이는 채로 시작한다
      const at = await scroller.evaluate((el) => el.scrollTop);
      await nav(page).getByRole("link", { name: "더 보기" }).click();
      await expect(page).toHaveURL(/support/);
      await nav(page).getByRole("link", { name }).click();
      await expect(scroller).toBeVisible();
      await page.waitForTimeout(100);
      expect(Math.abs((await scroller.evaluate((el) => el.scrollTop)) - at)).toBeLessThan(2);
      await shown();
      // 초점이 있는 동안에는 숨지 않는다
      const button = main.getByRole("button", { name: held }).filter({ visible: true });
      if ((await button.count()) > 0) {
        await by(list, -200, -10);
        await page.keyboard.press("Tab");
        await button.focus();
        await by(list, 60, 60);
        await shown();
        await button.blur();
      }
      await scroller.evaluate((el) => el.scrollTo({ top: 0 }));
      await shown();
    }
  });

for (const scheme of ["dark", "light"] as const)
  test(`출처는 바탕과 3:1 쯤으로 옅고, 올리거나 대비를 높이면 진해진다 (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/rank");
    const contrast = () =>
      page.evaluate(() => {
        const light = (color: string) => {
          const [r, g, b] = color.match(/[\d.]+/g)!.map((n) => {
            const c = Number(n) / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
        };
        const [a, b] = [
          light(getComputedStyle(document.querySelector("footer p")!).color),
          light(getComputedStyle(document.body).backgroundColor),
        ].sort((a, b) => b - a);
        return (a! + 0.05) / (b! + 0.05);
      });
    await expect(page.locator("footer p")).toBeVisible();
    expect(await contrast()).toBeGreaterThan(3);
    expect(await contrast()).toBeLessThan(3.2);
    await page.emulateMedia({ colorScheme: scheme, contrast: "more" });
    expect(await contrast()).toBeGreaterThan(12);
  });
