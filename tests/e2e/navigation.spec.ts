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
    await page.goto("/awards", { waitUntil: "commit" });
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
    await page.goto("/awards");
    await expect(nav(page)).toBeVisible();
    await expect(page.locator("[data-fab]")).toHaveCount(0);
    if (rail) expect(await gapUnderMenu()).toBe(40);
    await actAs(page, "demo-reader-1");
    await open(page, "/awards");
    await expect(page.locator("[data-fab]")).toBeVisible();
    const at = await places();
    for (const path of ["/awards", "/support", "/"]) {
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
    // 레일의 메뉴 버튼은 화면 제목과(낮은 화면에서는 앱바와) 한 줄에 있고, 네 항목은 그 아래에 위쪽부터 선다. 휴대폰의 막대에는 메뉴 버튼이 없다
    if (width >= 540) {
      const [button, bar, first, fab, icon] = [
        await box(menu(page)),
        await box(height > 421 ? page.locator("main h1:visible").first() : page.locator("header")),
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
    await page.route("**/awards**", () => {});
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

test("내 서재에서 공지 상세까지 들어갔다 나와도 독서기록부로 바로 간다", async ({ page }) => {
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
  await nav(page).getByRole("link", { name: "독서기록부" }).click();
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
  [1199, 800],
  [1200, 800],
  [1440, 900],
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
    await expect(page).toHaveURL(/\/awards$/);
    await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
    await still(page);
    await narrowRail(page);
  });

test("빠르게 여러 번 눌러도 마지막 상태로 멎고, 휴대폰의 폭이 되거나 새로 열면 접혀 있으며, 어디에도 저장하지 않는다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await actAs(page, "demo-reader-1");
  await open(page, "/awards");
  for (let i = 0; i < 6; i++) await menu(page).click({ delay: 0 });
  await still(page);
  await narrowRail(page);
  await menu(page).click();
  await still(page);
  await wideRail(page);
  expect(
    await page.evaluate(() =>
      [document.cookie, ...Object.keys(localStorage), ...Object.keys(sessionStorage)].join(),
    ),
  ).not.toMatch(/rail|nav|menu/i);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(menu(page)).toHaveAttribute("aria-expanded", "false");
  await narrowRail(page);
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
  test(`폭 ${width} 의 내 서재는 전체 폭에 ${columns}열로 서고, 레일을 펴도 그대로다`, async ({ page }) => {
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
    expect(await look()).toEqual(before);
  });

test("1199px 과 1200px 사이에서 내 서재 · 어워드 · 더 보기의 크기가 튀지 않고, 칸 사이가 넓어지지 않는다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-1");
  const sizes = () =>
    page
      .locator(
        "[data-library] li, [data-library-book] > span, [data-ranking] li, [data-ranking] h2, main p, main h2",
      )
      .filter({ visible: true })
      .evaluateAll((els) =>
        els.slice(0, 40).map((el) => {
          const { x, width, height } = el.getBoundingClientRect();
          return [x, width, height];
        }),
      );
  for (const name of ["내 서재", "어워드", "더 보기"]) {
    await page.setViewportSize({ width: 1199, height: 800 });
    await open(page, "/");
    await nav(page).getByRole("link", { name }).click();
    await expect.poll(async () => (await sizes()).length).toBeGreaterThan(3);
    await page.waitForTimeout(500);
    const before = await sizes();
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.waitForTimeout(100);
    const after = await sizes();
    expect(after).toHaveLength(before.length);
    after.forEach((now, i) =>
      now.forEach((value, side) =>
        expect(Math.abs(value - before[i]![side]!), `${name} ${i}`).toBeLessThan(1.1),
      ),
    );
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "/awards");
  const [fourth, fifth] = [
    await box(page.locator("[data-ranking] li").nth(3)),
    await box(page.locator("[data-ranking] li").nth(4)),
  ];
  expect(fifth.x - fourth.x - fourth.width).toBeCloseTo(16, 0);
});

// 막대가 늘 자리를 차지하는 환경(맥의 "항상 보기", 윈도우)처럼 만든다. 화면이 넘치면 막대가 생기며 내용이 밀린다
for (const [width, height] of [
  [1440, 900],
  [1200, 800],
  [1199, 800],
  [1024, 768],
] as const)
  test(`${width}×${height} 에서 레일을 펴고 접는 모든 프레임에 스크롤 막대가 생기지 않고 내용이 움직이지 않는다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page, "demo-reader-1");
    for (const path of ["/", "/awards", "/support"]) {
      await open(page, path);
      await page.addStyleTag({ content: "::-webkit-scrollbar { width: 15px; height: 15px }" });
      await page.waitForTimeout(600);
      const looks = await page.evaluate(async () => {
        const root = document.scrollingElement!;
        const parts = [
          ...document.querySelectorAll(
            "header a, header button, main :is(li, h1, h2, [data-library-book]), footer p",
          ),
        ].filter((el) => el.checkVisibility());
        const look = () =>
          JSON.stringify([
            [root.clientWidth, root.clientHeight, root.scrollWidth, root.scrollHeight],
            parts.map((el) => {
              const { x, y, width } = el.getBoundingClientRect();
              return [x, y, width];
            }),
          ]);
        const button = document.querySelector<HTMLElement>("nav button[aria-expanded]")!;
        const seen = [look()];
        for (let press = 0; press < 2; press++) {
          button.click();
          for (let frame = 0; frame < 36; frame++) {
            await new Promise(requestAnimationFrame);
            seen.push(look());
          }
        }
        return { frames: seen.length, kinds: new Set(seen).size, parts: parts.length };
      });
      expect(looks.parts, path).toBeGreaterThan(3);
      expect({ ...looks, parts: 0 }, path).toEqual({ frames: 73, kinds: 1, parts: 0 });
    }
  });

test("동작 줄이기에서는 레일이 움직임 없이 바뀐다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 768, height: 500 });
  await actAs(page, "demo-reader-1");
  await open(page, "/awards");
  await menu(page).click();
  expect(await page.evaluate(() => document.querySelector("[data-part=sheet]")!.getAnimations().length)).toBe(
    0,
  );
  await wideRail(page);
  await page.keyboard.press("Escape");
  await narrowRail(page);
});

for (const [width, height] of [
  [390, 844],
  [844, 390],
  [768, 600],
] as const)
  test(`${width}×${height} 의 내 서재와 어워드에서 위쪽 줄은 제자리에 떠 있고 목록이 그 뒤로 지나간다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page, "demo-reader-1");
    await open(page, "/");
    const main = page.locator("main:visible");
    for (const [name, list, button] of [
      ["내 서재", "[data-library]", "정렬하기"],
      ["어워드", "[data-ranking]", /연도 고르기$/],
    ] as const) {
      await nav(page).getByRole("link", { name }).click();
      const scroller = page.locator(list);
      await expect(scroller.locator("li").first()).toBeVisible();
      const cover = main.locator("[data-cover]");
      /** 줄 뒤의 바탕의 불투명도와 높이 */
      const shade = () =>
        cover.evaluate((el) => {
          const { opacity, height } = getComputedStyle(el, "::before");
          return [opacity, parseFloat(height)];
        });
      const floating = main.getByRole("button", { name: button }).filter({ visible: true });
      const places = async () => [await box(cover), await box(floating), await box(scroller)];
      const at = await places();
      // 목록은 앱바의 바로 밑에서부터 있고, 첫 줄은 떠 있는 줄의 아래에서 시작한다. 줄 뒤의 바탕은 늘 켜져 있고 첫 줄의 앞에서 끝난다
      expect(at[2]!.y).toBe((await box(main)).y);
      expect((await box(scroller.locator("li").first())).y).toBe(at[0]!.y + at[0]!.height);
      const shaded = ["1", at[0]!.height];
      expect(await shade()).toEqual(shaded);
      for (const step of [30, 40, 60, -20, 25, -25, 25, -25, 400, -300]) {
        await scroller.evaluate((el, top) => el.scrollBy({ top, behavior: "instant" }), step);
        await page.waitForTimeout(40);
        expect(await places()).toEqual(at);
      }
      expect(await shade()).toEqual(shaded);
      // 글과 빈자리는 뒤의 목록이, 버튼은 버튼이 받는다
      const { y, height: tall } = at[0]!;
      const hit = (x: number) =>
        scroller.evaluate((el, [x, y]) => el.contains(document.elementFromPoint(x!, y!)), [
          x,
          y + tall / 2,
        ] as const);
      const spot = at[1]!;
      expect(await hit(spot.x + spot.width / 2)).toBe(false);
      expect(await hit(at[0]!.x + at[0]!.width / 2)).toBe(true);
      const before = await scroller.evaluate((el) => el.scrollTop);
      await page.mouse.move(at[0]!.x + at[0]!.width / 2, y + tall / 2);
      await page.mouse.wheel(0, 40);
      await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(before);
      // 뒤로 옮긴 초점이 떠 있는 줄에 가리지 않는다
      const items = scroller.locator("li button");
      await scroller.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
      await items.last().focus();
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press("Shift+Tab");
        const focused = page.locator(":focus");
        if (!(await scroller.evaluate((el) => el.contains(document.activeElement)))) break;
        // 보이는 자리보다 큰 카드(가로로 든 휴대폰의 어워드)는 가운데에 선다
        const { y: top, height: size } = await box(focused);
        if (size <= at[2]!.height - tall - 88) expect(top).toBeGreaterThanOrEqual(y + tall - 1);
      }
    }
  });

test("스크롤해 둔 화면으로 옮겨 오거나 맨 위에서 휙 넘겨도 위쪽 줄은 모든 프레임에서 목록을 덮고 있다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await actAs(page, "demo-reader-1");
  await open(page, "/");
  // 프레임마다, 목록이 줄의 뒤에 있는데 바탕이 다 켜져 있지 않으면 적는다
  await page.evaluate(() => {
    const seen = { frames: 0, bare: [] as string[] };
    Object.assign(window, { seen });
    const look = () => {
      const main = [...document.querySelectorAll("main")].find((el) => el.checkVisibility());
      const list = main?.querySelector("[data-library], [data-ranking]");
      const cover = main?.querySelector("[data-cover]");
      if (list && list.scrollTop > 0) {
        const opacity = cover ? getComputedStyle(cover, "::before").opacity : "없음";
        seen.frames++;
        if (opacity !== "1") seen.bare.push(`${list.scrollTop}px: ${opacity}`);
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  const go = async (name: string, list: string) => {
    await nav(page).getByRole("link", { name }).click();
    await expect(page.locator(`${list} li`).first()).toBeVisible();
    await page.waitForTimeout(250);
  };
  for (const [name, list] of [
    ["내 서재", "[data-library]"],
    ["어워드", "[data-ranking]"],
  ] as const) {
    await go(name, list);
    await page.locator(list).evaluate((el) => el.scrollBy({ top: 220, behavior: "instant" }));
    await page.waitForTimeout(250);
  }
  await go("내 서재", "[data-library]");
  await go("어워드", "[data-ranking]");
  const { frames, bare } = await page.evaluate(
    () => (window as unknown as { seen: { frames: number; bare: string[] } }).seen,
  );
  expect(frames).toBeGreaterThan(20);
  expect(bare).toEqual([]);
});

// 다르면 Safari 에서는 스크롤할 때 새 줄이 그려질 때마다 보던 줄이 밀린다
for (const [width, height] of [
  [390, 844],
  [844, 390],
  [768, 1024],
] as const)
  test(`${width}×${height} 의 내 서재에서 아직 그리지 않은 줄의 높이가 그린 줄과 같다`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await actAs(page, "demo-reader-1");
    await open(page, "/");
    await nav(page).getByRole("link", { name: "내 서재" }).click();
    const rows = page.locator("[data-library] li:has(button)");
    await expect(rows.first()).toBeVisible();
    const tall = await rows.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(tall.length).toBeGreaterThan(20);
    expect(Math.max(...tall) - Math.min(...tall)).toBeLessThan(0.1);
  });

test("출처 알약은 어느 언어에서나 책 추가와 겹치지 않고, 바깥은 뒤의 목록이 눌린다", async ({ page }) => {
  await actAs(page, "demo-reader-1");
  for (const [lang, text] of [
    ["ko", "도서 정보 제공: "],
    ["en", "Book info by "],
    ["zh-Hans", "图书信息提供："],
    ["zh-Hant", "書籍資訊提供："],
    ["ja", "書籍情報提供: "],
  ] as const) {
    await page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, "/awards");
    await expect(page.locator("[data-fab]")).toBeVisible();
    // 예시 데이터에는 링크가 없다. 실제 화면과 같은 글과 링크를 넣는다
    await page.locator("footer p").evaluate((el, text) => {
      const link = Object.assign(document.createElement("a"), { href: "#", textContent: "YES24" });
      el.replaceChildren(text, link);
    }, text);
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      const pill = await box(page.locator("footer p"));
      const fab = await box(page.locator("[data-fab]"));
      const where = `${lang} ${width}`;
      expect(pill.height, where).toBe(24);
      if (width < 540) expect(pill.x + pill.width, where).toBeLessThan(fab.x);
      const hits = await page.evaluate(
        ({ x, y, width }) =>
          [x + 4, x + width - 4, x - 6, x + width + 6].map((at) => {
            const hit = document.elementFromPoint(at, y + 12);
            return hit?.closest("footer a") ? "link" : hit?.closest("main") ? "main" : hit?.tagName;
          }),
        pill,
      );
      expect(hits, where).toEqual(["link", "link", "main", "main"]);
    }
  }
});

for (const scheme of ["dark", "light"] as const)
  test(`출처 알약은 외곽선 없이 뒤가 비치고, 어떤 표지 위에서도 3:1 을 넘는다 (${scheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/awards");
    const pill = page.locator("footer p");
    await expect(pill).toBeVisible();
    await expect(pill).toHaveCSS("box-shadow", "none");
    await expect(pill).toHaveCSS("border-width", "0px");
    const look = () =>
      pill.evaluate((el) => {
        // 화면에 그려지는 값으로 바꿔 읽는다
        const paint = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
        const over = (under: string, ...colors: string[]) => {
          for (const color of [under, ...colors]) {
            paint.fillStyle = color;
            paint.fillRect(0, 0, 1, 1);
          }
          const [r, g, b] = [...paint.getImageData(0, 0, 1, 1).data].map((n) => {
            const c = n / 255;
            return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
          });
          return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! + 0.05;
        };
        const { color, backgroundColor } = getComputedStyle(el);
        const ink = over("#000", color);
        const [white, black] = [over("#fff", backgroundColor), over("#000", backgroundColor)];
        const contrast = (back: number) => Math.max(ink, back) / Math.min(ink, back);
        return { worst: Math.min(contrast(white), contrast(black)), through: white / black };
      });
    const usual = await look();
    expect(usual.worst).toBeGreaterThan(3);
    expect(usual.through).toBeGreaterThan(1.5);
    // 대비를 높이면 비치지 않고 진해진다
    await page.emulateMedia({ colorScheme: scheme, contrast: "more" });
    const strong = await look();
    expect(strong.through).toBeCloseTo(1, 2);
    expect(strong.worst).toBeGreaterThan(12);
  });

test("어워드의 옛 주소는 쿼리까지 새 주소로 옮겨진다", async ({ request }) => {
  for (const [from, to] of [
    ["/rank", "/awards"],
    ["/rank?year=2026", "/awards?year=2026"],
    ["/rank/a/b?year=2026", "/awards/a/b?year=2026"],
  ] as const) {
    const response = await request.get(from, { maxRedirects: 0 });
    expect([response.status(), response.headers().location]).toEqual([308, to]);
  }
});
