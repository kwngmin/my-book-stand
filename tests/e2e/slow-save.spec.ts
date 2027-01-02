import { expect, test, type Page } from "@playwright/test";

// 저장이 느린 동안 읽은 옛 책장이 방금 고친 것을 덮지 않는지 본다. 저장은 늦게 닿고, 읽는 것은 바로 답한다
const SLOW = 6000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name }).click();
const shelf = (page: Page) => page.getByRole("listbox").filter({ visible: true });
const options = (page: Page) => shelf(page).getByRole("option");
const stars = (page: Page) =>
  page.locator("main").getByRole("group", { name: /별점$/ }).filter({ visible: true }).first();
const given = (page: Page) => stars(page).getByRole("button", { pressed: true });
const ids = (page: Page) => options(page).evaluateAll((all) => all.map((el) => el.id));

test.setTimeout(45_000);

async function enter(page: Page, user: string, { fails = false, slow = SLOW } = {}) {
  await page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
  await page.goto("/");
  await expect(shelf(page)).toBeVisible();
  await page.waitForLoadState("networkidle");
  const log = { asked: 0, saves: 0, saved: 0 };
  page.on("request", (request) => request.url().includes("/api/shelf/") && log.asked++);
  await page.route("**/*", async (route) => {
    if (!route.request().headers()["next-action"]) return route.fallback();
    log.saves++;
    await sleep(slow);
    if (fails) await route.abort();
    else await route.fulfill({ response: await route.fetch() });
    log.saved++;
  });
  return log;
}
/** 지금 별점과 다른 점수를 준다 */
async function rate(page: Page) {
  const before = (await given(page).count()) ? await given(page).getAttribute("value") : null;
  const next = before === "2" ? "4" : "2";
  await stars(page).locator(`button[value="${next}"]`).click();
  await expect(given(page)).toHaveAttribute("value", next);
  return { before, next };
}
const visitAwards = async (page: Page) => {
  await tab(page, "어워드");
  await expect(page).toHaveURL(/\/awards/);
  await expect(page.locator("[data-rank-book]").filter({ visible: true }).first()).toBeVisible();
  await tab(page, "독서기록부");
  await expect(shelf(page)).toBeVisible();
};
/** 내 서재에서 한 줄이 통째로 사라질, 이 해에만 있는 책을 뺀다 */
const removeOnly = async (page: Page, rows: string[]) => {
  await page.getByRole("button", { name: "목록 열기" }).click();
  const buttons = page.getByRole("button", { name: /독서기록부에서 빼기$/ });
  const titles = (await buttons.evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")!))).map(
    (label) => label.replace(/ 독서기록부에서 빼기$/, ""),
  );
  const title = titles.find((each) => {
    const mine = rows.filter((row) => row.includes(each));
    return mine.length === 1 && mine[0]!.split("#").length === 2;
  })!;
  await buttons.nth(titles.indexOf(title)).click();
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  return title;
};
/** 저장이 끝나고 다시 맞출 때까지, 본 것이 한 번도 바뀌지 않는다 */
const holds = async (page: Page, log: { saved: number }, look: () => Promise<unknown>, value: unknown) => {
  const until = async () => expect(await look()).toEqual(value);
  while (log.saved === 0) {
    await until();
    await page.waitForTimeout(150);
  }
  for (let i = 0; i < 10; i++) {
    await until();
    await page.waitForTimeout(150);
  }
};

test("별점을 저장하는 동안 어워드에 다녀와도 준 별점이 남고, 책장은 저장 뒤에 한 번만 다시 묻는다", async ({
  page,
}) => {
  const log = await enter(page, "demo-reader-4");
  const { next } = await rate(page);
  await visitAwards(page);
  expect(log.saved).toBe(0);
  await holds(page, log, () => given(page).getAttribute("value"), next);
  expect(log.asked).toBe(1);
});

test("별점을 저장하지 못하면 어워드에 다녀왔어도 준 적 없는 것으로 돌아간다", async ({ page }) => {
  const log = await enter(page, "demo-reader-5", { fails: true });
  const { before, next } = await rate(page);
  await visitAwards(page);
  expect(log.saved).toBe(0);
  await expect(given(page)).toHaveAttribute("value", next);
  await expect.poll(() => log.saved, { timeout: 10_000 }).toBe(1);
  await page.waitForTimeout(1000);
  await expect(stars(page).getByRole("button", { pressed: true })).toHaveCount(before ? 1 : 0);
  if (before) await expect(given(page)).toHaveAttribute("value", before);
  expect(log.asked).toBe(1);
});

test("순서를 저장하는 동안 어워드에 다녀와도 옮긴 순서가 남는다", async ({ page }) => {
  const log = await enter(page, "demo-reader-6");
  const [a, b] = await ids(page);
  await page.getByRole("button", { name: "목록 열기" }).click();
  await expect(page.locator("[data-row]").first()).toHaveAttribute("data-drawn");
  await page.locator("[data-grip]").first().focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const first = async () => (await ids(page)).slice(0, 2);
  expect(await first()).toEqual([b, a]);
  await visitAwards(page);
  expect(log.saved).toBe(0);
  await holds(page, log, first, [b, a]);
  expect(log.asked).toBe(1);
});

test("책을 빼는 동안 어워드에 다녀와도 뺀 책이 기록부와 내 서재에 돌아오지 않는다", async ({ page }) => {
  const log = await enter(page, "demo-reader-8");
  await tab(page, "내 서재");
  const rows = page.locator("[data-library-book]").filter({ visible: true });
  await expect(rows.first()).toBeVisible();
  const texts = await rows.allTextContents();
  await tab(page, "독서기록부");
  await expect(options(page).first()).toBeVisible();
  const before = (await ids(page)).length;
  const title = await removeOnly(page, texts);
  await visitAwards(page);
  expect(log.saved).toBe(0);
  // 여기서부터 내 서재는 새로 받지 못한다. 기록부에서 넣어 준 것만 보인다
  await page.route("**/api/library/**", () => {});
  // 같은 연도를 또 고치면 그 연도의 지금 모습이 내 서재에 들어간다
  await page.waitForTimeout(700);
  await rate(page);
  await holds(page, log, async () => (await ids(page)).length, before - 1);
  await tab(page, "내 서재");
  await expect(rows.first()).toBeVisible();
  expect((await rows.allTextContents()).filter((text) => text.includes(title))).toEqual([]);
});

test("정보를 못 받은 책을 다시 묻는 동안 준 별점은 저장이 느려도 남는다", async ({ page }) => {
  const log = await enter(page, "demo-reader-9");
  await page.route("**/api/shelf/**", async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { books: object[] };
    const books = body.books.map((book, i) => (i === 1 ? { ...book, status: "pending" } : book));
    await route.fulfill({ response, json: { ...body, books } });
  });
  await visitAwards(page);
  await expect.poll(() => log.asked, { timeout: 8000 }).toBe(2); // 돌아와서 한 번, 3초 뒤 또 한 번
  await page.waitForTimeout(300);
  const { next } = await rate(page);
  await holds(page, log, () => given(page).getAttribute("value"), next);
});

test("저장하는 동안 다른 연도와 어워드에 다녀와 그 연도를 다시 골라도 준 별점이 남는다", async ({ page }) => {
  const log = await enter(page, "demo-reader-14", { slow: 9000 });
  const button = page.getByRole("button", { name: /연도 고르기$/ }).filter({ visible: true });
  const here = (await button.textContent())!;
  const pick = async (year: RegExp | string) => {
    await button.click();
    const items = page.getByRole("menuitemradio");
    if (typeof year === "string") await items.filter({ hasText: year }).first().click();
    else await items.filter({ hasNotText: here }).filter({ hasText: year }).first().click();
    await expect(page.getByRole("menu")).toHaveCount(0);
  };
  const { next } = await rate(page);
  await pick(/[1-9]\d*권/);
  await expect(button).not.toHaveText(here);
  await expect(stars(page)).toBeVisible();
  await visitAwards(page);
  await pick(here);
  await expect(button).toHaveText(here);
  await expect(stars(page)).toBeVisible();
  expect(log.saved).toBe(0);
  await holds(page, log, () => given(page).getAttribute("value"), next);
});

for (const fails of [false, true])
  test(`저장하는 동안 여러 화면을 거쳐 기록부가 새로 만들어져도 별점이 ${fails ? "되돌아간다" : "남는다"}`, async ({
    page,
  }) => {
    const log = await enter(page, fails ? "demo-reader-16" : "demo-reader-13", { fails, slow: 12_000 });
    await shelf(page).evaluate((el) => el.setAttribute("data-old", ""));
    const { before, next } = await rate(page);
    await tab(page, "어워드");
    await expect(page).toHaveURL(/\/awards/);
    await tab(page, "더 보기");
    await expect(page).toHaveURL(/\/support$/);
    // Next 는 같은 자리의 화면을 셋까지 남긴다. 없는 책장을 셋 열어 내 책장을 밀어낸다
    for (const id of ["nothing001", "nothing002", "nothing003"]) {
      await page.evaluate(
        (href) =>
          (window as unknown as { next: { router: { push: (href: string) => void } } }).next.router.push(
            href,
          ),
        `/s/${id}`,
      );
      await expect(page).toHaveURL(new RegExp(id));
      await page.waitForTimeout(300);
    }
    await tab(page, "독서기록부");
    await expect(shelf(page)).toBeVisible();
    await expect(shelf(page)).not.toHaveAttribute("data-old");
    expect(log.saved).toBe(0);
    await expect(given(page)).toHaveAttribute("value", next);
    if (!fails) return holds(page, log, () => given(page).getAttribute("value"), next);
    await expect.poll(() => log.saved, { timeout: 15_000 }).toBe(1);
    await page.waitForTimeout(1000);
    await expect(given(page)).toHaveCount(before ? 1 : 0);
    if (before) await expect(given(page)).toHaveAttribute("value", before);
  });
