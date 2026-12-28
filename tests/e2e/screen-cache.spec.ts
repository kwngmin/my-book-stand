import { expect, test, type Page } from "@playwright/test";

const actAs = (page: Page, id: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: id, url: "http://127.0.0.1:3113" }]);
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name });
const profile = (page: Page) => page.getByRole("button", { name: /프로필 메뉴$/ });
const shelf = (page: Page) => page.getByRole("listbox");
const library = (page: Page) => page.locator("[data-library-book]").filter({ visible: true });
const cards = (page: Page) => page.locator("[data-rank-book]").filter({ visible: true });
const notices = (page: Page) => page.locator('main a[href^="/support/"]').filter({ visible: true });
const article = (page: Page) => page.locator("main article h1").filter({ visible: true });
const openSupport = async (page: Page) => {
  await profile(page).click();
  await page.getByRole("menuitem", { name: "고객센터" }).click();
};
const rested = (page: Page) => page.waitForLoadState("networkidle");

/** 화면과 API 의 답을 모두 늦춘다. 미리 받기도 함께 늦어진다 */
const slowDown = (page: Page, ms: number) =>
  page.route("**/*", async (route) => {
    const { rsc, "next-action": action } = route.request().headers();
    if (rsc || action || route.request().url().includes("/api/"))
      await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue().catch(() => {});
  });

/** 프레임마다 본 것. bones 는 보인 스켈레톤, texts 는 look 의 자리에 보인 글이 바뀐 차례 */
const record = (page: Page, look: string) =>
  page.evaluate((selector) => {
    const seen = { bones: 0, texts: [] as string[] };
    Object.assign(window, { seen });
    const shown = (el: Element) => el.checkVisibility({ opacityProperty: true });
    const frame = () => {
      if ((window as unknown as { seen: object }).seen !== seen) return;
      for (const el of document.querySelectorAll("[data-skeleton], [data-loading-indicator]"))
        if (shown(el) && Number(getComputedStyle(el).opacity) > 0.02) seen.bones++;
      const text = [...document.querySelectorAll(selector)].filter(shown).map((el) => el.textContent);
      if (text.length > 0 && seen.texts.at(-1) !== text.join("|")) seen.texts.push(text.join("|"));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, look);
const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { bones: number; texts: string[] } }).seen);

test("서버가 느려도 다시 가는 화면은 스켈레톤 없이 바로 나온다", async ({ page }) => {
  test.setTimeout(60_000);
  await actAs(page, "demo-reader-22");
  await page.goto("/");
  await expect(shelf(page)).toBeVisible();
  // 모두 한 번씩 연다. 화면이 넷을 넘어 오래된 것은 DOM 이 버려진다
  for (const [go, ready] of [
    [() => tab(page, "내 서재").click(), library],
    [() => tab(page, "어워드").click(), cards],
    [() => openSupport(page), notices],
    [() => notices(page).first().click(), article],
  ] as const) {
    await go();
    await expect(ready(page).first()).toBeVisible();
    await rested(page);
  }
  await slowDown(page, 700);
  await record(page, "nothing");
  for (const [name, go, ready] of [
    ["공지 → 어워드", () => tab(page, "어워드").click(), cards],
    ["어워드 → 고객센터", () => openSupport(page), notices],
    ["고객센터 → 공지", () => notices(page).first().click(), article],
    ["공지 → 내 서재", () => tab(page, "내 서재").click(), library],
    ["내 서재 → 기록부", () => tab(page, "기록부").click(), shelf],
    ["기록부 → 어워드", () => tab(page, "어워드").click(), cards],
    ["어워드 → 기록부", () => tab(page, "기록부").click(), shelf],
    // 어워드에서 툴바로 돌아온 것은 뒤로 간 것이라, 그 앞은 내 서재다
    ["기록부 → 뒤로", () => page.goBack(), library],
  ] as const) {
    await go();
    await expect(ready(page).first(), name).toBeVisible();
    // 늦춘 답이 다 올 때까지 지켜본다
    await page.waitForTimeout(900);
    expect((await seen(page)).bones, name).toBe(0);
  }
});

test("처음 가는 어워드와 내 서재도 미리 받아 두어 스켈레톤이 보이지 않는다", async ({ page }) => {
  await actAs(page, "demo-reader-23");
  await slowDown(page, 400);
  await page.goto("/");
  await expect(shelf(page)).toBeVisible();
  await rested(page);
  await record(page, "nothing");
  await tab(page, "어워드").click();
  await expect(cards(page).first()).toBeVisible();
  await tab(page, "내 서재").click();
  await expect(library(page).first()).toBeVisible();
  await page.waitForTimeout(800);
  expect((await seen(page)).bones).toBe(0);
});

for (const [when, wait] of [
  ["곧바로", 0],
  ["조금 있다가", 2000],
] as const)
  test(`별점을 바꾸고 ${when} 어워드에 가면 새 순위만 보인다. 옛 순위가 보였다 바뀌지 않는다`, async ({
    page,
  }) => {
    await actAs(page, wait ? "demo-reader-21" : "demo-reader-20");
    await page.goto("/");
    const stars = page.locator("main").getByRole("group", { name: /별점$/ }).first();
    await expect(stars).toBeVisible();
    const title = (await stars.getAttribute("aria-label"))!.replace(/ 별점$/, "");
    await tab(page, "어워드").click();
    const card = page.locator("[data-ranking] li").filter({ hasText: title });
    const before = (await card.locator("[data-stats] .sr-only").textContent())!;
    await tab(page, "기록부").click();
    await rested(page);
    await slowDown(page, 300);

    // 준 점수를 다시 누르면 지워진다. 어느 쪽이든 읽은 사람의 수가 달라진다
    const given = await stars.locator("[aria-pressed=true]").count();
    const saved = page.waitForResponse((response) => "next-action" in response.request().headers());
    await stars
      .getByRole("button")
      .nth(given ? given - 1 : 4)
      .click();
    await saved;
    await page.waitForTimeout(wait);
    await record(page, `[data-ranking] li:has([value]) [data-stats] .sr-only`);
    await tab(page, "어워드").click();
    await expect(card.locator("[data-stats] .sr-only")).toBeAttached();
    await page.waitForTimeout(1500);
    const { texts, bones } = await seen(page);
    expect(texts).toHaveLength(1);
    expect(await card.locator("[data-stats] .sr-only").textContent()).not.toBe(before);
    if (wait) expect(bones).toBe(0);
  });

test("책을 빼고 여러 화면을 다녀와도 뺀 책이 기록부와 내 서재에 다시 보이지 않는다", async ({ page }) => {
  await actAs(page, "demo-reader-10");
  await page.goto("/?");
  await expect(shelf(page)).toBeVisible();
  await tab(page, "내 서재").click();
  await expect(library(page).first()).toBeVisible();
  const rows = await library(page).evaluateAll((all) => all.map((row) => row.textContent));
  await tab(page, "기록부").click();
  await rested(page);
  await page.getByRole("button", { name: "목록 열기" }).click();
  const remove = page.locator("[data-row]").getByRole("button", { name: /독서기록부에서 빼기$/ });
  const title = (await remove.first().getAttribute("aria-label"))!.replace(/ 독서기록부에서 빼기$/, "");
  const only = rows.some((row) => row.includes(title) && row.split("#").length === 2);
  const size = await remove.count();
  await remove.first().click();
  const saved = page.waitForResponse((response) => "next-action" in response.request().headers());
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(remove).toHaveCount(size - 1);
  await saved;
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // 화면을 넷 넘게 쌓아 책장의 DOM 이 버려지게 한다
  await tab(page, "어워드").click();
  await openSupport(page);
  await notices(page).first().click();
  await expect(article(page)).toBeVisible();
  await slowDown(page, 700);
  await tab(page, "기록부").click();
  await expect(shelf(page)).toBeVisible();
  // 늦춘 답이 오기 전의 첫 모습이다
  expect(await shelf(page).getByRole("option").count()).toBe(size - 1);
  await record(page, "[data-library-book] .truncate:first-child");
  await tab(page, "내 서재").click();
  await expect(library(page).first()).toBeVisible();
  await page.waitForTimeout(1500);
  const { texts, bones } = await seen(page);
  expect(bones).toBe(0);
  // 여러 해에 있던 책이면 줄은 남는다. 목록은 한 번 뜬 뒤로 바뀌지 않는다
  expect(texts).toHaveLength(1);
  if (only) expect(texts[0]).not.toContain(title);
  await tab(page, "기록부").click();
  await expect(shelf(page).getByRole("option")).toHaveCount(size - 1);
});

test("로그아웃하면 받아 둔 화면이 모두 버려진다. 다른 계정으로 들어와도 앞사람의 기록이 보이지 않는다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-10");
  await page.goto("/");
  await expect(shelf(page)).toBeVisible();
  const before = new URL(page.url()).pathname;
  await tab(page, "내 서재").click();
  await expect(library(page).first()).toBeVisible();
  await tab(page, "어워드").click();
  await rested(page);
  await profile(page).click();
  await page.getByRole("menuitem", { name: "로그아웃" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await rested(page);
  // 문서를 새로 받았다. 메모리에 두었던 것이 함께 사라진다
  await actAs(page, "demo-reader-22");
  await slowDown(page, 500);
  const asked: string[] = [];
  page.on("request", (request) => asked.push(new URL(request.url()).pathname));
  await record(page, "[role=listbox], [data-library-book]");
  await page.goto("/rank");
  await tab(page, "내 서재").click();
  await expect(library(page).first()).toBeVisible();
  expect(new URL(page.url()).pathname).not.toBe(before);
  expect(asked.filter((path) => path.startsWith(before))).toEqual([]);
});

test("다른 탭에서 로그아웃하면 받아 둔 화면으로 옮겨도 곧 앞사람의 것이 사라진다", async ({ page }) => {
  await actAs(page, "demo-reader-10");
  await page.goto("/");
  await expect(shelf(page)).toBeVisible();
  await tab(page, "내 서재").click();
  await expect(library(page).first()).toBeVisible();
  await rested(page);
  await page.context().clearCookies();
  await tab(page, "어워드").click();
  // 서버에 다시 그려 달라고 하지 않고 떴지만, 보는 사람이 바뀐 것을 알고 문서를 새로 받는다
  await expect(profile(page)).toHaveText("메뉴");
  await expect(page.getByRole("button", { name: "책 추가", exact: true })).toHaveCount(0);
  await expect(page.locator("[role=listbox], [data-library-book]")).toHaveCount(0);
});

test("본인의 기록이 담긴 미리 받기는 어디에도 저장되지 않고, 기기의 저장소에도 기록이 없다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-1"); // 닉네임이 "책 읽는 고양이"
  const stored: string[] = [];
  let ahead = 0;
  page.on("response", async (response) => {
    if (!("rsc" in response.request().headers())) return;
    const cache = response.headers()["cache-control"] ?? "";
    const body = await response.text().catch(() => "");
    if (!/"entries"|"initial"|"yearsOf"|dem2nanum2/.test(body)) return;
    ahead++;
    if (!/no-store/.test(cache)) stored.push(`${response.url()} ${cache}`);
  });
  await page.goto("/rank");
  await expect(cards(page).first()).toBeVisible();
  await rested(page);
  await tab(page, "내 서재").click();
  await expect(library(page).first()).toBeVisible();
  await rested(page);
  expect(ahead).toBeGreaterThan(0);
  expect(stored).toEqual([]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
});
