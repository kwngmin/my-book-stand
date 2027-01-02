import { expect, test, type Page } from "@playwright/test";

const currentYear = Number(
  new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Seoul", year: "numeric" }).format(new Date()),
);
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

/** 책 추가 창을 열고, 찾아서 한 권을 고른다 */
async function openAndPick(page: Page) {
  await page
    .context()
    .addCookies([{ name: "mbs-demo-user", value: "demo-reader-18", url: "http://127.0.0.1:3113" }]);
  await page.goto("/awards");
  return pickIn(page);
}
async function pickIn(page: Page) {
  await page.getByRole("button", { name: "책 추가", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "책 추가" });
  await dialog.getByRole("searchbox").fill("1984");
  await page.keyboard.press("Enter");
  await dialog.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  return dialog;
}
const yearsIn = (texts: string[]) => texts.map((text) => Number(text.slice(0, 4)));
/** 올해부터 2024년까지와, 이 사람의 책이 있는 그 앞의 해 */
const OLDEST = currentYear - 3;
const EVERY_YEAR = [
  ...new Set([...Array.from({ length: currentYear - 2023 }, (_, i) => currentYear - i), OLDEST]),
];
/** 초점이 있는 것에 테두리가 보이는지, 화면 끝에서 얼마나 떨어졌는지 */
const ring = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement!;
    const { outlineOffset, outlineWidth, outlineStyle } = getComputedStyle(el);
    const { left, right } = el.getBoundingClientRect();
    return {
      shown: el.matches(":focus-visible") && outlineStyle !== "none",
      gap: Math.min(left, innerWidth - right) - parseFloat(outlineOffset) - parseFloat(outlineWidth),
    };
  });

test("데스크톱의 책 추가 창에서 연도는 메뉴로 뜨고, 올해부터 2024년까지와 책이 있는 앞선 해를 고른다. 찾은 말과 고른 책은 남는다", async ({
  page,
}) => {
  const dialog = await openAndPick(page);
  const year = dialog.getByRole("button", { name: /연도 고르기$/ });
  await expect(year).toHaveText(`${currentYear}년`);
  await expect(page.locator("select")).toHaveCount(0);
  await year.click();
  const items = page.getByRole("menuitemradio");
  await expect(items).toHaveCount(EVERY_YEAR.length);
  expect(yearsIn(await items.allTextContents())).toEqual(EVERY_YEAR);
  // 책이 있는 해에는 기록부처럼 권수가 붙는다
  await expect(items.first()).toHaveText(new RegExp(`^${currentYear}년\\d+권$`));
  await expect(items.last()).toHaveText(new RegExp(`^${OLDEST}년\\d+권$`));
  await items.last().click();
  await expect(year).toHaveText(`${OLDEST}년`);
  expect((await ring(page)).shown).toBe(false);

  // 다시 열면 고른 연도가 보인다. Escape 는 메뉴만 닫는다
  await year.press("Enter");
  await expect(items.last()).toBeFocused();
  await expect(items.last()).toBeInViewport({ ratio: 1 });
  const menu = (await page.getByRole("menu").boundingBox())!;
  expect(menu.y).toBeGreaterThanOrEqual(0);
  expect(menu.y + menu.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(year).toBeFocused();
  await expect(dialog.getByRole("searchbox")).toHaveValue("1984");
  await expect(dialog.getByRole("group", { name: `${OLDEST}년에 1권 추가` })).toBeVisible();

  // 고른 책을 다 빼면 버튼이 사라지지만, 다음에 고른 책도 고른 연도에 추가한다
  const books = dialog.getByRole("list", { name: "검색 결과" }).getByRole("button");
  await books.first().click();
  await expect(year).toHaveCount(0);
  await books.nth(1).click();
  await expect(year).toHaveText(`${OLDEST}년`);
  await expect(dialog.getByRole("button", { name: "1권 추가", exact: true })).toBeEnabled();
});

test("휴대폰의 책 추가 창에서 연도는 시트로 뜬다. 뒤로 가기 · Escape · 끌어내리기는 시트만 닫는다", async ({
  browser,
}) => {
  const context = await browser.newContext(PHONE);
  const page = await context.newPage();
  const dialog = await openAndPick(page);
  const year = page.locator('[role=dialog] [aria-label$="연도 고르기"]');
  const sheet = page.getByRole("dialog", { name: "연도", exact: true });
  const address = page.url();
  const closed = async () => {
    await expect(sheet).toHaveCount(0);
    await expect(year).toBeFocused();
    await expect(dialog).toBeVisible();
    expect(page.url()).toBe(address);
  };

  await year.tap();
  await expect(sheet).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(sheet.locator("li button")).toHaveCount(EVERY_YEAR.length);
  expect(yearsIn(await sheet.locator("li button").allTextContents())).toEqual(EVERY_YEAR);
  await page.goBack();
  await closed();

  await year.tap();
  await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");
  await closed();

  await year.tap();
  await page.waitForTimeout(400);
  const { y } = (await sheet.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const touch = (type: "touchStart" | "touchMove" | "touchEnd", at?: number) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: at === undefined ? [] : [{ x: 195, y: at }] });
  await touch("touchStart", y + 24);
  for (let i = 1; i <= 10; i++) {
    await touch("touchMove", y + 24 + i * 25);
    await page.waitForTimeout(16);
  }
  await touch("touchEnd");
  await closed();

  // 고르면 시트만 닫히고 테두리는 보이지 않는다. 찾은 말과 고른 책은 남는다
  await year.tap();
  await sheet.getByRole("button", { name: `${currentYear - 1}년` }).tap();
  await closed();
  expect((await ring(page)).shown).toBe(false);
  await expect(dialog.getByRole("searchbox")).toHaveValue("1984");
  await expect(dialog.getByRole("group", { name: `${currentYear - 1}년에 1권 추가` })).toBeVisible();
  await context.close();
});

for (const colorScheme of ["light", "dark"] as const)
  test(`${colorScheme}에서 키보드로 고른 연도의 초점 테두리는 화면 끝에서 떨어져 있다`, async ({
    browser,
  }) => {
    const context = await browser.newContext({ ...PHONE, colorScheme });
    await context.addCookies([
      { name: "mbs-demo-user", value: "demo-reader-18", url: "http://127.0.0.1:3113" },
    ]);
    const page = await context.newPage();
    await page.goto("/awards");
    await page.evaluate((mode) => (document.documentElement.dataset.theme = mode), colorScheme);
    await pickIn(page);
    const year = page.locator('[role=dialog] [aria-label$="연도 고르기"]');
    for (const button of [year, page.locator('main [aria-label$="연도 고르기"]')]) {
      await button.press("Enter");
      const sheet = page.getByRole("dialog", { name: "연도", exact: true });
      await expect(sheet.locator("[aria-current]")).toBeFocused();
      const inSheet = await ring(page);
      expect(inSheet.shown).toBe(true);
      expect(inSheet.gap).toBeGreaterThanOrEqual(3);
      await page.keyboard.press("Enter");
      await expect(button).toBeFocused();
      if (button === year) {
        await page.keyboard.press("Escape");
      } else {
        const onButton = await ring(page);
        expect(onButton.shown).toBe(true);
        expect(onButton.gap).toBeGreaterThanOrEqual(3);
      }
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await context.close();
  });
