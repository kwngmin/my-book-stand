import { expect, test } from "@playwright/test";

test("고객센터는 누구나 보고, 공개한 공지만 글 그대로 나온다", async ({ page, request }) => {
  await page.goto("/rank");
  await page.getByRole("button", { name: "프로필 메뉴" }).click();
  await page.getByRole("menuitem", { name: "고객센터" }).click();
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
  await page.getByRole("link", { name: "고객센터" }).click();
  await expect(notices).toHaveCount(2);
  const draft = "/support/00000000-0000-4000-8000-0000000000a3";
  await page.goto(draft);
  await expect(page.getByRole("heading", { name: "찾을 수 없는 공지입니다" })).toBeVisible();
  for (const path of [draft, "/support"])
    expect(await (await request.get(path)).text()).not.toMatch(/쓰다 만 공지|아직 공개하지/);
});

test("개인정보처리방침은 제목 줄의 오른쪽 끝에 있고, 다섯 언어 모두 제목과 겹치거나 잘리지 않는다", async ({
  page,
}) => {
  test.setTimeout(40_000);
  for (const lang of ["ko", "en", "zh-Hans", "zh-Hant", "ja"]) {
    await page.context().addCookies([{ name: "lang", value: lang, url: "http://127.0.0.1:3113" }]);
    for (const [width, height] of [
      [320, 568],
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
          const [title, link] = [shown("main h1"), shown('main a[href="/privacy"]')];
          const text = (el: Element) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return range.getBoundingClientRect();
          };
          return {
            title: text(title).right,
            cut: title.scrollWidth > title.clientWidth,
            left: text(link).left,
            right: innerWidth - text(link).right,
            touch: parseFloat(getComputedStyle(link, "::after").height),
            middle: Math.abs(
              link.getBoundingClientRect().top +
                link.offsetHeight / 2 -
                title.getBoundingClientRect().top -
                title.offsetHeight / 2,
            ),
          };
        }, size);
        const where = `${lang} ${width} ${size}`;
        expect(seen.cut, where).toBe(false);
        expect(seen.left - seen.title, where).toBeGreaterThanOrEqual(12);
        expect(seen.right, where).toBeCloseTo(16, 0);
        expect(seen.touch, where).toBeGreaterThanOrEqual(48);
        expect(seen.middle, where).toBeLessThanOrEqual(1);
      }
    }
  }
});
