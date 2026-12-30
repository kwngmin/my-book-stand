import { expect, test } from "@playwright/test";

test("더 보기는 누구나 보고, 공개한 공지만 글 그대로 나온다", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/rank");
  const nav = page.getByRole("navigation", { name: "화면" });
  const more = nav.getByRole("link", { name: "더 보기" });
  await more.click();
  await expect(page).toHaveURL(/\/support$/);
  await expect(page).toHaveTitle("더 보기 · 마이북스탠다드");
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("더 보기");
  const notices = page.locator("main li a").filter({ visible: true });
  await expect(notices).toHaveText([
    /^책마다 메모를 남길 수 있습니다2026년 12월 28일$/,
    /^마이북스탠다드를 엽니다/,
  ]);
  await expect(more).toHaveAttribute("aria-current", "page");
  await notices.first().click();
  const article = page.locator("article").filter({ visible: true });
  await expect(article.getByRole("heading", { name: "책마다 메모를 남길 수 있습니다" })).toBeVisible();
  await expect(article).toContainText("<b>이 줄은 꾸밈 없이 그대로 보입니다</b>");
  await expect(article.getByRole("link")).toHaveAttribute("href", "https://example.com/notes");
  await expect(page).toHaveTitle("책마다 메모를 남길 수 있습니다 · 마이북스탠다드");
  // 안으로 들어가도 더 보기가 고른 상태이고, 돌아가는 링크와 더 보기 어느 쪽으로도 나온다
  await expect(nav.locator("[aria-current]")).toHaveText("더 보기");
  await page.locator("main").getByRole("link", { name: "더 보기" }).click();
  await expect(notices).toHaveCount(2);
  await page.locator('main a[href="/privacy"]').filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(nav.locator("[aria-current]")).toHaveText("더 보기");
  await more.click();
  await expect(page).toHaveURL(/\/support$/);
  await expect(notices).toHaveCount(2);
  const draft = "/support/00000000-0000-4000-8000-0000000000a3";
  await page.goto(draft);
  await expect(page.getByRole("heading", { name: "찾을 수 없는 공지입니다" })).toBeVisible();
  for (const path of [draft, "/support"])
    expect(await (await request.get(path)).text()).not.toMatch(/쓰다 만 공지|아직 공개하지/);
});

test("개인정보처리방침은 공지사항 위에서 본문의 폭을 채우고, 다섯 언어 모두 잘리지 않는다", async ({
  page,
}) => {
  test.setTimeout(40_000);
  for (const lang of ["ko", "en", "zh-Hans", "zh-Hant", "ja"]) {
    await page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);
    for (const [width, height] of [
      [280, 653],
      [390, 844],
      [844, 390],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/support");
      await expect(page.locator("main li a").filter({ visible: true })).toHaveCount(2);
      for (const size of ["100%", "200%"]) {
        const seen = await page.evaluate((size) => {
          document.documentElement.style.fontSize = size;
          const shown = (selector: string) =>
            [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.checkVisibility())!;
          const link = shown('main a[href="/privacy"]');
          const box = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect;
          const range = document.createRange();
          range.selectNodeContents(link);
          return {
            bar: box(shown("main h1")),
            link: box(link),
            text: box({ getBoundingClientRect: () => range.getBoundingClientRect() } as Element),
            head: box(shown("main h2")),
            list: box(shown("main ul")),
            cut: link.scrollWidth > link.clientWidth || link.scrollHeight > link.clientHeight,
          };
        }, size);
        const { link, text, list } = seen;
        const where = `${lang} ${width} ${size}`;
        expect(seen.cut, where).toBe(false);
        expect(link.height, where).toBeGreaterThanOrEqual(48);
        expect([link.left, link.right], where).toEqual([list.left, list.right]);
        expect((text.left + text.right) / 2, where).toBeCloseTo((link.left + link.right) / 2, 0);
        expect(link.top, where).toBeGreaterThanOrEqual(seen.bar.bottom);
        expect(link.bottom, where).toBeLessThanOrEqual(seen.head.top);
      }
    }
  }
});

test("공지사항 상세와 개인정보처리방침의 돌아가는 화살표는 같고, 왼쪽 끝이 본문과 같다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const arrows: (string | null)[] = [];
  for (const to of [page.locator("main li a"), page.locator('main a[href="/privacy"]')]) {
    await page.goto("/support");
    await to.filter({ visible: true }).first().click();
    await page.waitForURL(/\/support\/.|\/privacy$/);
    const back = page.locator("main").getByRole("link", { name: "더 보기" }).filter({ visible: true });
    await expect(back).toBeVisible();
    expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    const icon = await back.locator("path").evaluate((el) => el.getBoundingClientRect().left);
    const body = await page
      .locator("article h1")
      .filter({ visible: true })
      .evaluate((el) => el.getBoundingClientRect().left);
    expect(Math.abs(icon - body)).toBeLessThanOrEqual(1);
    arrows.push(await back.locator("path").getAttribute("d"));
  }
  expect(arrows[1]).toBe(arrows[0]);
});

test("넓은 화면의 더 보기는 고르기 전에 옆을 비워 두고, 고른 것이 옆에서 바뀌며 목록은 보던 자리에 남는다", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/support");
  const main = page.locator("main").filter({ visible: true });
  const article = page.locator("article").filter({ visible: true });
  const rows = main.locator("li a").filter({ visible: true });
  const guide = main.getByText("공지사항이나 개인정보처리방침을 선택해 주세요.");
  // 아직 고르지 않았으면 안내뿐이고 고른 표시가 없다
  await expect(guide).toBeVisible();
  await expect(article).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 }).filter({ visible: true })).toHaveText("더 보기");
  await expect(rows).toHaveCount(2);
  await expect(main.locator("[aria-current], [data-selected]")).toHaveCount(0);
  await expect(main.getByRole("link", { name: "더 보기" }).filter({ visible: true })).toHaveCount(0);
  const [list, detail] = [(await rows.first().boundingBox())!, (await guide.boundingBox())!];
  expect(detail.x).toBeGreaterThanOrEqual(list.x + list.width + 24);
  await main
    .locator("ul")
    .first()
    .evaluate((el) => (el.dataset.same = "yes"));

  await rows.nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/support\/./);
  await expect(article.getByRole("heading", { level: 1 })).toHaveText("마이북스탠다드를 엽니다");
  await expect(guide).toBeHidden();
  await expect(rows.nth(1)).toHaveAttribute("aria-current", "page");
  await expect(rows.first()).not.toHaveAttribute("aria-current");
  await expect(rows.nth(1)).toBeFocused();
  await expect(page.locator("[data-same]")).toBeVisible();
  await main.locator('a[href="/privacy"]').filter({ visible: true }).first().click();
  await expect(article.getByRole("heading", { level: 1 })).toHaveText("개인정보처리방침");
  await page.goBack();
  await expect(article.getByRole("heading", { level: 1 })).toHaveText("마이북스탠다드를 엽니다");

  // 좁히면 고른 공지만 남고, 돌아가는 링크로 목록에 간다. 다시 넓히면 나란하다
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(rows).toHaveCount(0);
  await expect(article).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 768 });
  await expect(rows).toHaveCount(2);
  await expect(article).toBeVisible();
  await page.setViewportSize({ width: 768, height: 1024 });
  await main.getByRole("link", { name: "더 보기" }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/support$/);
  await expect(rows).toHaveCount(2);
  await expect(article).toHaveCount(0);
});
