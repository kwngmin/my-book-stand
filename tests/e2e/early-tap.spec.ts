import { expect, test, type Page } from "@playwright/test";

/**
 * 화면은 왔지만 스크립트가 아직 붙지 않은 상태를 만든다. 스크립트를 모두 붙잡아 두고, release 를 불러야 내보낸다.
 * 메뉴나 시트가 나타난 횟수도 센다
 */
async function openWithoutScripts(
  page: Page,
  { path = "/rank", user = "demo-reader-20", name = /프로필 메뉴$/ as string | RegExp } = {},
) {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await page.addInitScript(() => {
    const seen = { shown: 0 };
    Object.assign(window, { seen });
    let before = false;
    new MutationObserver(() => {
      const now = [...document.querySelectorAll("[role=menu], [role=dialog]")].some(
        (popup) => popup.getClientRects().length > 0,
      );
      if (now && !before) seen.shown++;
      before = now;
    }).observe(document, { childList: true, subtree: true });
  });
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
  await page.goto(path, { waitUntil: "commit" });
  const button = page.getByRole("button", { name });
  await expect(button).toBeVisible();
  return { button, release };
}
const timesShown = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { shown: number } }).seen.shown);

for (const how of ["마우스", "키보드"] as const)
  test(`스크립트가 붙기 전에 ${how}로 두 번 누른 프로필 버튼도 붙은 뒤에 메뉴를 한 번 연다`, async ({
    page,
  }) => {
    const { button, release } = await openWithoutScripts(page);
    const menu = page.getByRole("menu");
    await button.focus();
    for (let i = 0; i < 2; i++) await (how === "마우스" ? button.click() : page.keyboard.press("Enter"));
    await expect(menu).toHaveCount(0);
    release();
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute("aria-expanded", "true");
    // 버튼 아래, 오른쪽 끝에 맞춰 뜬다
    await expect
      .poll(async () => {
        const [box, at] = [(await menu.boundingBox())!, (await button.boundingBox())!];
        return [Math.round(box.x + box.width - at.x - at.width), Math.round(box.y - at.y - at.height)];
      })
      .toEqual([0, 6]);
    await page.keyboard.press("ArrowDown");
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    await page.waitForTimeout(500);
    expect(await timesShown(page)).toBe(1);
    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(button).toBeFocused();
    // 그 뒤로는 보통 버튼이다. 누르면 열리고 다시 누르면 닫힌다
    await button.click();
    await expect(menu).toBeVisible();
    await button.click();
    await expect(menu).toHaveCount(0);
  });

test("휴대폰에서 스크립트가 붙기 전에 누른 프로필 버튼도 붙은 뒤에 시트를 한 번 연다", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const { button, release } = await openWithoutScripts(page);
  const sheet = page.getByRole("dialog", { name: "프로필 메뉴" });
  await button.tap();
  await expect(sheet).toHaveCount(0);
  release();
  await expect(sheet).toBeVisible();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(await timesShown(page)).toBe(1);
  await sheet.getByRole("button", { name: "메뉴 닫기" }).tap();
  await expect(sheet).toHaveCount(0);
  await expect(button).toBeFocused();
  await context.close();
});

// 예시 계정의 책장. 2026년에 책이 가장 많고 2011년은 비어 있다
const SHELF = "/s/dem2she2f2";
const OPENERS = [
  { name: "책 추가", path: `${SHELF}?year=2024`, year: "2024" },
  { name: "첫 책 추가", path: `${SHELF}?year=2011`, year: "2011" },
  { name: "목록 열기", path: `${SHELF}?year=2024`, year: null },
];
for (const phone of [false, true])
  for (const { name, path, year } of OPENERS)
    test(`${phone ? "휴대폰에서 " : ""}스크립트가 붙기 전에 두 번 누른 ${name}도 붙은 뒤에 한 번 열린다`, async ({
      browser,
    }) => {
      const context = await browser.newContext(
        phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : {},
      );
      const page = await context.newPage();
      const { button, release } = await openWithoutScripts(page, { path, user: "demo-me", name });
      const dialog = page.getByRole("dialog");
      const press = () => (phone ? button.tap() : button.click());
      // "첫 책 추가"는 붙은 뒤에 책장의 크기에 맞춰 선다. 나머지 둘은 붙어도 그 자리다
      const place = name === "첫 책 추가" ? null : await button.boundingBox();
      const visits = await page.evaluate(() => history.length);
      await press();
      // 자판으로 누른 것도 같다
      await (phone ? press() : page.keyboard.press("Enter"));
      await expect(dialog).toHaveCount(0);
      release();
      await expect(dialog).toBeVisible();
      if (year) await expect(dialog.getByRole("button", { name: /연도 고르기$/ })).toHaveText(`${year}년`);
      else await expect(page).toHaveURL(/view=list/);
      await page.waitForTimeout(700);
      expect(await timesShown(page)).toBe(1);
      expect(await page.evaluate(() => history.length)).toBe(visits);
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      if (!year) await expect(button).toBeFocused();
      if (place) expect(await button.boundingBox()).toEqual(place);
      // 그 뒤로는 보통 버튼이다
      await press();
      await expect(dialog).toBeVisible();
      expect(await timesShown(page)).toBe(2);
      await context.close();
    });

test("로그인하지 않으면 스크립트가 붙기 전에도 뒤에도 책 추가 버튼이 없다", async ({ page }) => {
  const { release } = await openWithoutScripts(page, { user: "", name: /언어 고르기$/ });
  const add = page.getByRole("button", { name: "책 추가" });
  await expect(add).toHaveCount(0);
  release();
  await expect.poll(() => page.evaluate(() => "next" in window)).toBe(true);
  await expect(add).toHaveCount(0);
});
