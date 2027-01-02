import { expect, test, type Page } from "@playwright/test";

// 예시 사용자는 모두 별점을 준 사람이다. 서재의 응답에서 별점을 걷어 준 적 없는 사람으로 만든다
const DAY = 24 * 60 * 60 * 1000;
/** 화면이 조용해지기를 기다리는 2초보다 넉넉히 길다 */
const LONG_ENOUGH = 4000;

const hint = (page: Page) => page.getByRole("dialog", { name: "별점을 남겨보세요" });
/** 첫 화면의 로고와 움직임이 다 끝나고 2초를 더 기다린 뒤에 뜬다 */
const appears = (page: Page) => expect(hint(page)).toBeVisible({ timeout: 12_000 });
const closeButton = (page: Page) =>
  hint(page).locator("button:not([data-sheet-handle])", { hasText: "일주일 동안 보지 않기" });
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name }).click();

async function enter(page: Page, user: string, { empty = false, path = "/" } = {}) {
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
  await page.route("**/api/library/**", async (route) => {
    const response = await route.fetch();
    const { books } = (await response.json()) as { books: object[] };
    const unrated = empty ? [] : books.map((book) => ({ ...book, rating: null, ratedYears: [] }));
    await route.fulfill({ response, json: { books: unrated } });
  });
  await page.goto(path);
}
async function addBook(page: Page, button: string, query: string) {
  await page.getByRole("button", { name: button, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "책 추가" });
  await dialog.getByRole("searchbox").fill(query);
  await page.keyboard.press("Enter");
  await dialog.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await dialog.getByRole("button", { name: "1권 추가", exact: true }).click();
  await expect(dialog).toHaveCount(0);
}

test("별점을 준 적 없는 사람이 기록부를 열면 뜨고, 닫으면 7일 동안 뜨지 않는다", async ({ page }) => {
  await enter(page, "demo-reader-3");
  const saves: string[] = [];
  page.on("request", (request) => request.method() === "POST" && saves.push(request.url()));
  await appears(page);
  // 치고 있던 글쇠가 별점이 되지 않게 초점은 창에 있다
  await expect(hint(page)).toBeFocused();
  // 시범은 두 번 하고 빈 별로 끝난다. 저장하지 않는다
  const star = hint(page).locator("[data-star-demo] span span").first();
  await expect.poll(() => star.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await expect(hint(page).getByRole("button", { pressed: true })).toHaveCount(0);
  await expect.poll(() => star.evaluate((el) => el.getAnimations().length)).toBe(0);
  expect(await star.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  expect(saves).toEqual([]);

  await closeButton(page).click();
  await expect(hint(page)).toHaveCount(0);
  const stored = await page.evaluate(() => Object.entries({ ...localStorage }));
  expect(stored).toEqual([["rating-hint-until", expect.stringMatching(/^\d{13}$/)]]);
  await tab(page, "내 서재");
  await page.waitForTimeout(LONG_ENOUGH);
  await expect(hint(page)).toHaveCount(0);

  await page.addInitScript((later) => {
    const now = Date.now;
    Date.now = () => now() + later;
  }, 7 * DAY);
  await page.reload();
  await appears(page);
  await page.keyboard.press("Escape");
  await expect(hint(page)).toHaveCount(0);
});

test("별을 누르면 저장되고 닫히며, 화면의 별점도 맞고 다시 뜨지 않는다", async ({ page }) => {
  await enter(page, "demo-reader-15");
  await appears(page);
  const label = (await hint(page).getByRole("group").getAttribute("aria-label"))!;
  await page.unroute("**/api/library/**");
  await hint(page).getByRole("button", { name: "4점" }).click();
  await expect(hint(page)).toHaveCount(0);
  await tab(page, "내 서재");
  await page
    .locator("[data-library-book]")
    .filter({ hasText: label.replace(/ 별점$/, "") })
    .first()
    .click();
  const stars = page.getByRole("group", { name: label });
  await expect(stars.getByRole("button", { name: "4점, 다시 누르면 지움" })).toBeVisible();
  await page.waitForTimeout(LONG_ENOUGH);
  await expect(hint(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("처음 추가한 직후 그 책으로 뜬다. 다른 창이 열려 있는 동안에는 기다린다", async ({ page }) => {
  await enter(page, "demo-reader-2", { empty: true });
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.goto(`${new URL(page.url()).pathname}?year=2013`);
  await page.waitForLoadState("networkidle");
  await addBook(page, "첫 책 추가", "1984");
  // 잇달아 추가하려고 바로 다시 연다
  await page.getByRole("button", { name: "책 추가", exact: true }).click();
  await page.waitForTimeout(LONG_ENOUGH);
  await expect(hint(page)).toHaveCount(0);
  await page.keyboard.press("Escape");
  await appears(page);
  const title = await page.locator("[data-book-id]").first().getAttribute("aria-label");
  const label = (await hint(page).getByRole("group").getAttribute("aria-label"))!;
  expect(title).toContain(label.replace(/ 별점$/, ""));
});

test("어워드에서 추가하면 거기서는 뜨지 않고, 기록부로 갔을 때 뜬다", async ({ page }) => {
  await enter(page, "demo-reader-3", { path: "/rank" });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(LONG_ENOUGH);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await tab(page, "독서기록부");
  await appears(page);
});
