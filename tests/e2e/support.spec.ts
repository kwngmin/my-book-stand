import { expect, test } from "@playwright/test";

test("고객센터는 누구나 보고, 공개한 공지만 글 그대로 나온다", async ({ page, request }) => {
  await page.goto("/rank");
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("dialog", { name: "프로필 메뉴" }).getByRole("link", { name: "고객센터" }).click();
  await expect(page).toHaveURL(/\/support$/);
  const notices = page.locator("main li a").filter({ visible: true });
  await expect(notices).toHaveText([
    /^책마다 메모를 남길 수 있습니다2026년 12월 28일$/,
    /^마이북스탠다드를 엽니다/,
  ]);
  await expect(page.getByRole("navigation", { name: "화면" }).locator("[aria-current]")).toHaveCount(0);
  await notices.first().click();
  const article = page.locator("article");
  await expect(article.getByRole("heading", { name: "책마다 메모를 남길 수 있습니다" })).toBeVisible();
  await expect(article).toContainText("<b>이 줄은 꾸밈 없이 그대로 보입니다</b>");
  await expect(article.getByRole("link")).toHaveAttribute("href", "https://example.com/notes");
  await expect(page).toHaveTitle("책마다 메모를 남길 수 있습니다 · 마이북스탠다드");
  await page.locator("main").getByRole("link", { name: "고객센터" }).click();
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
    const back = page.locator("main").getByRole("link", { name: "고객센터" }).filter({ visible: true });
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
