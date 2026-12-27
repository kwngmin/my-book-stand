import { expect, test, type Page } from "@playwright/test";

/** 이 파일만 쓰는 예시 사용자. 시험끼리는 다른 연도에 추가한다 */
const actAs = (page: Page) =>
  page
    .context()
    .addCookies([{ name: "mbs-demo-user", value: "demo-reader-8", url: "http://127.0.0.1:3113" }]);
const card = (page: Page, n: number) => page.locator("[data-rank-book]:visible").nth(n);
const dialog = (page: Page) => page.getByRole("dialog");
const addButton = (page: Page) => dialog(page).getByRole("button", { name: /추가$|추가했습니다$/ });
const added = (page: Page) => dialog(page).getByRole("status");
const close = async (page: Page) => {
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
};
const myTitles = async (page: Page, year: number) => {
  await page.goto("/");
  await expect(page.getByRole("listbox")).toBeVisible();
  const mine = await page.request.get(`/api/shelf/${new URL(page.url()).pathname.slice(3)}/${year}`);
  return ((await mine.json()) as { books: { title: string }[] }).books.map(({ title }) => title);
};
const slowActions = (page: Page, ms: number) =>
  page.route("**/*", async (route) => {
    if ("next-action" in route.request().headers()) await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue().catch(() => {});
  });

for (const [name, width, height] of [
  ["바텀시트", 390, 844],
  ["바텀시트", 844, 390],
  ["가운데 창", 1440, 900],
] as const)
  test(`${width}×${height} 어워드의 책을 누르면 ${name}(으)로 뜨고, 닫으면 누른 카드로 초점이 돌아온다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page);
    await page.goto("/rank?year=2025");
    for (const n of [0, 4]) {
      const title = await page.locator("[data-ranking] h2").nth(n).textContent();
      await card(page, n).focus();
      await page.keyboard.press("Enter");
      await expect(dialog(page)).toHaveAccessibleName(title!);
      await page.waitForTimeout(400);
      const box = (await dialog(page).boundingBox())!;
      if (name === "바텀시트") expect(box.y + box.height).toBeCloseTo(height, 0);
      else expect(box.y + box.height / 2).toBeCloseTo(height / 2, 0);
      expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
      // 예스24는 그 책의 상품 페이지다. 둘 다 새 창에서 열리고, 책 정보 아래에 기록부의 펼친 책과 같은 모양으로 나란히 선다
      const [yes24, aladin] = ["예스24", "알라딘"].map((store) =>
        dialog(page).getByRole("link", { name: `${title} — ${store}에서 보기(새 창)` }),
      );
      await expect(yes24!).toHaveAttribute("href", /^https:\/\/www\.yes24\.com\/.*\d/);
      await expect(aladin!).toHaveAttribute("href", /^https:\/\/www\.aladin\.co\.kr\//);
      const rects = [];
      for (const each of [yes24!, aladin!]) {
        await expect(each).toHaveAttribute("target", "_blank");
        rects.push((await each.boundingBox())!);
      }
      expect(rects[0]!.y).toBe(rects[1]!.y);
      expect(rects[1]!.x - rects[0]!.x - rects[0]!.width).toBeGreaterThanOrEqual(7.9);
      const add = (await addButton(page).boundingBox())!;
      for (const { height } of [add, ...rects]) expect(height).toBeGreaterThanOrEqual(48);
      expect(rects[0]!.y + rects[0]!.height).toBeLessThanOrEqual(add.y);
      expect(add.y + add.height).toBeLessThanOrEqual(height);
      // 출처 문구는 화면에만 있다
      await expect(dialog(page).getByText("예시 책 정보")).toHaveCount(0);
      await expect(page.getByRole("contentinfo", { includeHidden: true })).toContainText("예시 책 정보");
      await close(page);
      await expect(card(page, n)).toBeFocused();
    }
  });

test("추가하면 버튼이 추가했습니다로 바뀌고 다시 열어도 그대로다. 저장하는 중에 다른 책을 열어도 섞이지 않는다", async ({
  page,
}) => {
  test.setTimeout(40_000);
  await actAs(page);
  const have = await myTitles(page, 2024);
  await page.goto("/rank?year=2024");
  await page.waitForLoadState("networkidle");
  const titles = await page.locator("[data-ranking] h2").allTextContents();
  /** 순위에는 있고 내 독서기록부에는 없는 책 */
  const mark = titles.findIndex((title) => !have.includes(title));
  const other = mark === 0 ? 1 : 0;
  await slowActions(page, 1500);
  await card(page, mark).click();
  const before = await addButton(page).evaluate((el) => (el as HTMLElement).offsetHeight);
  await addButton(page).click();
  await expect(addButton(page)).toBeDisabled({ timeout: 150 });
  await expect(addButton(page)).toHaveAttribute("aria-busy", "true");
  await expect(addButton(page)).toBeFocused();
  await close(page);

  // 저장하는 중에 연 다른 책은 아직 추가하지 않은 책이다
  await card(page, other).click();
  await expect(addButton(page)).toBeEnabled();
  await close(page);
  // 저장하는 중에 연도도 바꾼다
  await page.getByRole("button", { name: /연도 고르기$/ }).click();
  await page.getByRole("menuitemradio", { name: /^2025년/ }).click();
  await expect(page).toHaveURL(/year=2025/);
  await page.waitForTimeout(1700);
  const others = page.locator("[data-rank-book]:visible");
  for (let i = 0; i < Math.min(4, await others.count()); i++) {
    await others.nth(i).click();
    await expect(addButton(page)).toBeEnabled();
    await expect(added(page)).toHaveText("");
    await close(page);
  }
  await page.getByRole("button", { name: /연도 고르기$/ }).click();
  await page.getByRole("menuitemradio", { name: /^2024년/ }).click();
  await expect(page).toHaveURL(/year=2024/);
  await expect(page.getByText("2024년에 많이 읽은 책")).toBeAttached();
  await card(page, mark).click();
  await expect(added(page)).toHaveText("추가했습니다");
  await expect(addButton(page)).toBeDisabled();
  expect(await addButton(page).evaluate((el) => (el as HTMLElement).offsetHeight)).toBe(before);
  await close(page);

  // 다른 화면에 다녀와도 그대로고, 독서기록부에서 빼면 다시 추가할 수 있다
  const nav = page.getByRole("navigation", { name: "화면" });
  await nav.getByRole("link", { name: "기록부" }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.getByRole("button", { name: /연도 고르기$/ }).click();
  await page.getByRole("menuitemradio", { name: /^2024년/ }).click();
  await page.getByRole("button", { name: "목록 열기" }).click();
  const row = page.locator("[data-row]").filter({ hasText: titles[mark]! });
  await row.getByRole("button", { name: /독서기록부에서 빼기$/ }).click();
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(row).toHaveCount(0);
  await page.waitForTimeout(1700);
  await close(page);
  await nav.getByRole("link", { name: "어워드" }).click();
  await expect(page.locator("[data-ranking]:visible")).toBeVisible();
  await page.getByRole("button", { name: /연도 고르기$/ }).click();
  await page.getByRole("menuitemradio", { name: /^2024년/ }).click();
  await expect(page.getByText("2024년에 많이 읽은 책")).toBeAttached();
  await card(page, mark).click();
  await expect(addButton(page)).toBeEnabled();
});

test("독서기록부에 있는 책은 두 번 담기지 않고, 창에 이유가 나온다", async ({ page }) => {
  await actAs(page);
  const have = await myTitles(page, 2023);
  await page.goto("/rank?year=2023");
  await page.waitForLoadState("networkidle");
  const titles = await page.locator("[data-ranking] h2").allTextContents();
  const mark = titles.findIndex((title) => have.includes(title));
  await card(page, mark).click();
  await addButton(page).click();
  await expect(dialog(page).getByRole("alert")).toHaveText("이미 2023년에 추가한 책입니다");
  await expect(addButton(page)).toBeEnabled();
  await close(page);
  await card(page, mark).click();
  await expect(dialog(page).getByRole("alert")).toHaveText("");
});

test("연결이 끊기면 창에 알리고 다시 누를 수 있다", async ({ page }) => {
  await actAs(page);
  await page.goto("/rank?year=2025");
  await page.waitForLoadState("networkidle");
  await page.route("**/*", (route) =>
    "next-action" in route.request().headers() ? route.abort() : route.continue(),
  );
  await card(page, 0).click();
  await addButton(page).click();
  await expect(dialog(page).getByRole("alert")).not.toHaveText("");
  await expect(addButton(page)).toBeEnabled();
});

test("로그인하지 않은 사람이 추가를 누르면 로그인 화면으로 간다", async ({ page }) => {
  await page.goto("/rank?year=2025");
  await card(page, 0).click();
  await dialog(page).getByRole("link", { name: "2025년 기록부에 추가", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(dialog(page)).toHaveCount(0);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1440, 900],
] as const)
  test(`${width}×${height} 네 화면과 고객센터의 제목 줄은 글자의 왼쪽 끝과 높이, 굵기가 같다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page);
    await page.goto("/");
    await expect(page.getByRole("listbox")).toBeVisible();
    const shelf = new URL(page.url()).pathname;
    const seen: Record<string, unknown> = {};
    for (const path of [shelf, `${shelf}?view=library`, "/friends", "/rank", "/support"]) {
      await page.goto(path);
      const text = page.locator("main .bar-title:visible").filter({ hasText: /./ });
      await expect(text).toHaveCount(1);
      await page.waitForTimeout(250);
      seen[path] = await text.evaluate((el) => {
        const first = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode()!;
        const range = document.createRange();
        range.selectNodeContents(first);
        const { x, y, height } = range.getBoundingClientRect();
        const { fontSize, lineHeight, fontWeight } = getComputedStyle(el);
        return { x: Math.round(x), y, height, fontSize, lineHeight, fontWeight };
      });
    }
    for (const [path, each] of Object.entries(seen)) expect(each, path).toEqual(seen[shelf]);
    expect(seen[shelf]).toMatchObject({
      x: width === 844 ? expect.any(Number) : 16,
      fontSize: "19px",
      lineHeight: "28px",
      fontWeight: "700",
    });
  });

test("추가 버튼의 연도는 실제로 담기는 연도다. 뒤로 · 앞으로 가서 순위의 연도가 바뀌어도 같다", async ({
  page,
}) => {
  await page.context().addCookies([{ name: "lang", value: "ko", url: "http://127.0.0.1:3113" }]);
  await actAs(page);
  const sent: { isbn13s: string[]; year: number }[] = [];
  // 담지는 않고 무엇을 담으려 했는지만 본다
  await page.route("**/*", (route) => {
    if (!("next-action" in route.request().headers())) return route.continue();
    sent.push((route.request().postDataJSON() as typeof sent)[0]!);
    return route.abort();
  });
  const nav = page.getByRole("navigation", { name: "화면" });
  const button = dialog(page).getByRole("button", { name: /^\d{4}년 기록부에 추가$/ });
  /** 열려 있지 않으면 첫 책을 열고, 버튼에 적힌 연도와 보낸 연도를 견준다 */
  const check = async (year?: number) => {
    await page.waitForTimeout(500);
    if ((await dialog(page).count()) === 0) await card(page, 0).click();
    const label = parseInt((await button.textContent())!);
    if (year) expect(label).toBe(year);
    const before = sent.length;
    await button.click();
    await expect.poll(() => sent.length).toBe(before + 1);
    expect(sent.at(-1)!.year).toBe(label);
    await expect(button).toBeEnabled();
  };
  await page.goto("/rank?year=2024");
  await check(2024);
  await close(page);
  // 연도를 바꾼 뒤에 연 창
  await page.getByRole("button", { name: /연도 고르기$/ }).click();
  await page.getByRole("menuitemradio", { name: /^2025년/ }).click();
  await expect(page.getByText("2025년에 많이 읽은 책")).toBeAttached();
  await check(2025);
  await close(page);
  // 올해의 순위에서 연 채로 뒤로 갔다가 앞으로 온다
  await nav.getByRole("link", { name: "둘러보기" }).click();
  await expect(page).toHaveURL(/\/friends/);
  await nav.getByRole("link", { name: "어워드" }).click();
  await expect(page.getByText("2026년에 많이 읽은 책")).toBeAttached();
  await check(2026);
  await page.goBack();
  await expect(page).toHaveURL(/\/friends/);
  await expect(dialog(page)).toHaveCount(0);
  await page.goForward();
  await expect(page).toHaveURL(/\/rank/);
  await check(2026);
  // 연 채로 주소의 연도만 바뀐다
  await page.evaluate(() => {
    const url = new URL(location.href);
    url.searchParams.set("year", "2024");
    history.pushState(null, "", url);
  });
  await check();
  await page.goBack();
  await check();
});
