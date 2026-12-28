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
    const menu = page.getByRole("dialog", { name: "프로필 메뉴" });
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
    await page.keyboard.press("Home");
    await expect(menu.getByRole("button").first()).toBeFocused();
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
  await expect(page.getByRole("dialog")).toHaveCount(1);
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
      if (!year) await expect(page).toHaveURL(/view=list/);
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
      // 연도는 책을 골라야 보인다. 검색 횟수에 걸리지 않게 한쪽에서만 본다
      if (year && !phone) {
        await dialog.getByRole("searchbox").fill("1984");
        await page.keyboard.press("Enter");
        await dialog.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
        await expect(dialog.getByRole("button", { name: /연도 고르기$/ })).toHaveText(`${year}년`);
      }
      await context.close();
    });

test("로그인하지 않으면 스크립트가 붙기 전에도 뒤에도 책 추가 버튼이 없다", async ({ page }) => {
  const { release } = await openWithoutScripts(page, { user: "", name: "프로필 메뉴" });
  const add = page.getByRole("button", { name: "책 추가" });
  await expect(add).toHaveCount(0);
  release();
  await expect.poll(() => page.evaluate(() => "next" in window)).toBe(true);
  await expect(add).toHaveCount(0);
});

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

for (const phone of [false, true])
  test(`${phone ? "휴대폰에서 " : ""}스크립트가 붙기 전에 누른 어워드 책 카드는 마지막 것만 한 번 열린다`, async ({
    browser,
  }) => {
    const context = await browser.newContext(phone ? PHONE : {});
    const page = await context.newPage();
    const { release } = await openWithoutScripts(page);
    const cards = page.locator("[data-rank-book]");
    const dialog = page.getByRole("dialog");
    const titleOf = (n: number) => page.locator("li:has([data-rank-book]) h2").nth(n).innerText();
    const press = (n: number) => (phone ? cards.nth(n).tap() : cards.nth(n).click());
    const place = await cards.nth(3).boundingBox();
    // 1~3위의 카드를 누르고, 4위의 카드를 두 번 누른다
    for (const n of [1, 3, 3]) await press(n);
    await expect(dialog).toHaveCount(0);
    release();
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading")).toHaveText(await titleOf(3));
    await page.waitForTimeout(700);
    expect(await timesShown(page)).toBe(1);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(cards.nth(3)).toBeFocused();
    expect(await cards.nth(3).boundingBox()).toEqual(place);
    // 그 뒤로는 보통 버튼이다
    await press(0);
    await expect(dialog.getByRole("heading")).toHaveText(await titleOf(0));
    await page.waitForTimeout(700);
    expect(await timesShown(page)).toBe(2);
    await context.close();
  });

test("스크립트가 붙기 전에 프로필 버튼과 책 카드를 눌렀으면 겹쳐 뜨지 않고 마지막 것만 열린다", async ({
  page,
}) => {
  const { button, release } = await openWithoutScripts(page);
  await button.click();
  await page.locator("[data-rank-book]").first().click();
  release();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page.getByRole("dialog", { name: "프로필 메뉴" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const { presses, from, to } of [
  { presses: ["이전 연도", "이전 연도", "이전 연도"], from: 2025, to: 2024 },
  { presses: ["이전 연도", "다음 연도"], from: 2024, to: 2025 },
  // 올해가 끝이다. 더 갈 곳이 없다
  { presses: ["다음 연도"], from: 2026, to: 2026 },
])
  test(`스크립트가 붙기 전에 ${from}년에서 누른 ${presses.join(", ")}는 마지막 쪽으로 한 해만 옮긴다`, async ({
    page,
  }) => {
    // 지나가는 연도도 적어 둔다
    await page.addInitScript(() => {
      const years: string[] = [];
      Object.assign(window, { years });
      new MutationObserver(() => {
        const year = /\d{4}/.exec(document.querySelector("[title='연도 고르기']")?.textContent ?? "")?.[0];
        if (year && year !== years.at(-1)) years.push(year);
      }).observe(document, { childList: true, subtree: true, characterData: true });
    });
    // 이 사람은 2023년부터 책이 있어, 연도는 거기까지 옮긴다
    const { release } = await openWithoutScripts(page, {
      path: `/s/dem2reader?year=${from}`,
      user: "demo-reader-0",
      name: "이전 연도",
    });
    // aria-disabled 인 버튼도 사람은 누를 수 있다
    for (const name of presses) await page.getByRole("button", { name }).click({ force: true });
    release();
    await expect(page.getByRole("option").first()).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`year=${to}`));
    await page.waitForTimeout(900);
    await expect(page).toHaveURL(new RegExp(`year=${to}`));
    const years = await page.evaluate(() => (window as unknown as { years: string[] }).years);
    expect(years).toEqual([...new Set([from, to])].map(String));
    // 그 뒤로는 누른 만큼 옮긴다
    const older = page.getByRole("button", { name: "이전 연도" });
    // 끝에 닿으면 aria-disabled 다
    for (let i = 0; i < 2; i++) await older.click({ force: true });
    await expect(page).toHaveURL(new RegExp(`year=${Math.max(to - 2, 2023)}`));
  });

for (const { presses, to } of [
  { presses: ["다음 책", "다음 책"], to: 17 },
  { presses: ["다음 책", "이전 책"], to: 15 },
])
  test(`스크립트가 붙기 전에 누른 소개 화면의 ${presses.join(", ")}은 마지막 쪽으로 한 권만 넘긴다`, async ({
    page,
  }) => {
    const { release } = await openWithoutScripts(page, { path: "/", user: "", name: "다음 책" });
    for (const name of presses) await page.getByRole("button", { name }).click();
    release();
    const chosen = page.locator("[role=option][aria-selected=true]");
    await expect(chosen).toHaveAttribute("aria-posinset", String(to));
    await page.waitForTimeout(900);
    await expect(chosen).toHaveAttribute("aria-posinset", String(to));
    await page.getByRole("button", { name: "다음 책" }).click();
    await expect(chosen).toHaveAttribute("aria-posinset", String(to + 1));
  });

// 처음 점수는 4점이다
for (const { presses, left } of [
  { presses: [2, 5, 5], left: 5 },
  { presses: [2, 4], left: 4 },
  { presses: [4, 4], left: null },
])
  test(`스크립트가 붙기 전에 누른 소개 화면의 별 ${presses.join(", ")}은 ${left ?? "지움"}으로 남는다`, async ({
    page,
  }) => {
    const { release } = await openWithoutScripts(page, { path: "/", user: "", name: "다음 책" });
    const stars = page.getByRole("group", { name: "고양이 목차 별점" }).getByRole("button");
    for (const n of presses) await stars.nth(n - 1).click();
    release();
    const given = () =>
      stars.evaluateAll((els) => els.flatMap((el, i) => (el.ariaPressed === "true" ? [i + 1] : [])));
    // 붙기 전과 답이 같을 수 있어, 붙고 나서 볼 때까지 기다린다
    await expect(page.getByRole("option").first()).toBeVisible();
    await page.waitForTimeout(700);
    expect(await given()).toEqual(left === null ? [] : [left]);
    await stars.nth(2).click();
    expect(await given()).toEqual([3]);
  });

test("동작을 줄인 소개 화면에서 스크립트가 붙기 전에 자판으로 누른 메모 표지도 열리고 초점이 따라간다", async ({
  browser,
}) => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const { button, release } = await openWithoutScripts(page, { path: "/", user: "", name: /메모 열기$/ });
  await button.focus();
  await page.keyboard.press("Enter");
  release();
  await expect(page.getByText("새벽 네 시 장을 읽다가")).toHaveCSS("opacity", "1");
  const close = page.getByRole("button", { name: "메모 닫기" });
  await expect(close).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button).toBeFocused();
  await page.close();
});
