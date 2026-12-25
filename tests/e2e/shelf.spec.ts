import { expect, test, type Page } from "@playwright/test";

// 책장 기록을 바꾸는 시험은 서로 겹치지 않게 다른 연도의 책을 쓴다.
const VISITOR = "/s/dem2reader";

async function signIn(page: Page, query = "") {
  await page.goto("/login");
  await page.getByRole("button", { name: /시작하기/ }).click();
  await page.waitForURL(/\/s\//);
  if (query) await page.goto(new URL(page.url()).pathname + query);
  await expect(page.getByRole("listbox")).toBeVisible();
}

const activeTitle = (page: Page) => page.locator("main h2").first();
const selected = (page: Page) => page.locator("[role=option][aria-selected=true]");

test("방향키로 넘기면 선택된 책이 낭독기에 전달되고 펼쳐진다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("listbox").focus();
  await expect(activeTitle(page)).toHaveText("데미안");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(activeTitle(page)).toHaveText("1984");
  const id = await selected(page).getAttribute("id");
  await expect(page.getByRole("listbox")).toHaveAttribute("aria-activedescendant", id!);
  await page.keyboard.press("End");
  await expect(selected(page)).toHaveAttribute("aria-posinset", "100");
  // 화면 근처의 책만 그린다
  expect(await page.getByRole("option").count()).toBeLessThan(70);
});

test("평점은 새로고침해도 남고, 같은 점수를 다시 누르면 지워진다", async ({ page }) => {
  await signIn(page, "?year=2025");
  const stars = page.locator("main").getByRole("group", { name: /평점$/ }).first();
  const four = stars.getByRole("button", { name: /^4점/ });
  await four.click();
  await expect(four).toHaveAttribute("aria-pressed", "true");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(four).toHaveAttribute("aria-pressed", "true");
  await four.click();
  await expect(four).toHaveAttribute("aria-pressed", "false");
});

test("빼고 다시 꽂고, 목록에서도 뺀다", async ({ page }) => {
  await signIn(page, "?year=2024");
  await expect(page.getByText("2024년 4권")).toBeVisible();
  const title = await activeTitle(page).textContent();
  await page.getByRole("button", { name: `${title} 책장에서 빼기` }).click();
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(page.getByText("2024년 3권")).toBeVisible();
  await expect(activeTitle(page)).not.toHaveText(title!);
  await expect(page.getByRole("listbox")).toBeFocused();
  await page.getByRole("button", { name: "책 꽂기" }).click();
  await page.getByRole("searchbox").fill(title!);
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "2024년에 꽂기" }).click();
  await expect(page.getByText("2024년 4권")).toBeVisible();
  await expect(activeTitle(page)).toHaveText(title!);

  // 목록에서 빼면 초점이 다음 줄의 빼기 버튼으로 간다
  await page.getByRole("button", { name: "목록으로 보기" }).click();
  const remove = page.locator("[data-row]").getByRole("button", { name: /책장에서 빼기$/ });
  const next = await remove.nth(1).getAttribute("aria-label");
  await remove.first().click();
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(remove.first()).toHaveAttribute("aria-label", next!);
  await expect(remove.first()).toBeFocused();
});

test("가득 찬 연도에는 서버가 거절한다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "책 꽂기" }).click();
  await page.getByRole("searchbox").fill("변신 4");
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await page.getByRole("button", { name: /년에 꽂기/ }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("최대 100권");
});

test("연도를 고르면 그 연도의 책만 나온다", async ({ page }) => {
  await signIn(page);
  const first = await page.getByRole("option").first().getAttribute("aria-setsize");
  expect(first).toBe("100");
  await page.getByRole("button", { name: "2025", exact: true }).click();
  await expect(page.getByRole("option").first()).toHaveAttribute("aria-setsize", "36");
  await expect(page).toHaveURL(/year=2025/);
});

test("로그인하지 않아도 볼 수 있지만 고칠 수는 없다", async ({ page, request }) => {
  await page.goto(VISITOR);
  await expect(page.getByRole("option").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /책 꽂기|빼기|점$|계정/ })).toHaveCount(0);
  const body = await (await request.get("/api/shelf/dem2reader/2026")).text();
  expect(body).not.toMatch(/profileId|displayName|demo-reader|email|독자/);
  const books = (JSON.parse(body) as { books: { finishedOn: string | null }[] }).books;
  expect(books.every((book) => book.finishedOn === null)).toBe(true);
  expect((await request.get("/api/shelf/nonexist22/2026")).status()).toBe(404);
});

for (const size of [
  { width: 1366, height: 650 },
  { width: 390, height: 664 },
  { width: 844, height: 390 }, // 가로로 든 휴대폰 — 책 이름은 책 옆에 놓인다
]) {
  test(`${size.width}×${size.height} 에서 연도와 탭이 화면 안에 있고 책과 겹치지 않는다`, async ({
    page,
  }) => {
    await page.setViewportSize(size);
    await signIn(page);
    await page.waitForTimeout(1200);
    const box = (await page.getByRole("navigation").boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    const links = (await page.locator("main a", { hasText: "알라딘" }).first().boundingBox())!;
    const book = (await selected(page).boundingBox())!;
    const beside = links.x + links.width <= book.x;
    expect(beside || links.y + links.height <= book.y).toBe(true);
    expect(links.y + links.height).toBeLessThanOrEqual(size.height);
  });
}

test("동작 줄이기에서는 곧장 바뀐다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await page.getByRole("listbox").focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(60);
  const book = selected(page);
  await expect(book).toHaveAttribute("data-turning", "");
  expect(
    await book.locator("[data-face=cover]").evaluate((el) => (el as HTMLElement).style.transform),
  ).toContain("scaleX(1)");
});

test("두 번째 손가락이 닿아도 끌기가 이어진다", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await signIn(page);
  await page.waitForTimeout(1000);
  const cdp = await context.newCDPSession(page);
  const touch = (type: string, touchPoints: object[]) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints } as never);
  const x = () =>
    page.locator("[role=listbox] > div").evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
  await touch("touchStart", [{ x: 300, y: 500, id: 1 }]);
  for (let i = 1; i <= 10; i++) await touch("touchMove", [{ x: 300 - i * 10, y: 500, id: 1 }]);
  await page.waitForTimeout(50);
  const before = await x();
  await touch("touchStart", [
    { x: 200, y: 500, id: 1 },
    { x: 60, y: 400, id: 2 },
  ]);
  await touch("touchMove", [
    { x: 190, y: 500, id: 1 },
    { x: 60, y: 400, id: 2 },
  ]);
  await page.waitForTimeout(50);
  expect(Math.abs((await x()) - before + 10)).toBeLessThan(2);
  await context.close();
});

test("순위는 1 · 2 · 3위가 크고 4위부터 한 줄에 두 권이다", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/rank?year=2025");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("2025년에 많이 읽은 책");
  const items = page.locator("main ol > li");
  await expect(items).toHaveCount(10);
  const boxes = await items.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect),
  );
  expect(boxes[0]!.width).toBeGreaterThan(boxes[3]!.width * 1.8);
  expect(boxes[3]!.y).toBe(boxes[4]!.y);
  expect(boxes[5]!.y).toBeGreaterThan(boxes[3]!.y);
  await expect(page.getByText("4위", { exact: true })).toBeVisible();
  for (const label of ["예스24", "알라딘"])
    await expect(page.getByRole("link", { name: label })).toHaveCount(10);
});

test("목록으로 바꾸면 커버플로우에서 보던 책이 보인다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("listbox").focus();
  await page.keyboard.press("End");
  await expect(selected(page)).toHaveAttribute("aria-posinset", "100");
  await page.getByRole("button", { name: "목록으로 보기" }).click();
  await expect(page.locator("[data-row]").last()).toBeInViewport();
});

test("마우스 휠 한 칸에 한 권씩 넘어간다", async ({ page }) => {
  await signIn(page);
  await page.getByRole("listbox").hover();
  for (const n of [2, 3]) {
    await page.mouse.wheel(0, 120);
    await expect(selected(page)).toHaveAttribute("aria-posinset", String(n));
    await page.waitForTimeout(400);
  }
  await page.mouse.wheel(0, -120);
  await expect(selected(page)).toHaveAttribute("aria-posinset", "2");
});

test("저장에 실패하면 되돌린다", async ({ page }) => {
  await signIn(page, "?year=2025");
  await expect(page.getByText("2025년 36권")).toBeVisible();
  const title = await activeTitle(page).textContent();
  await page.route("**/s/**", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await page.getByRole("button", { name: `${title} 책장에서 빼기` }).click();
  await page.getByRole("button", { name: "책 빼기" }).click();
  await expect(page.getByText("책을 빼지 못했습니다")).toBeVisible();
  await expect(page.getByText("2025년 36권")).toBeVisible();
});

test("순위에서 새 연도에 꽂고 돌아오면 그 연도가 보인다", async ({ page }) => {
  await signIn(page);
  await expect(page.getByRole("button", { name: "2015", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "rank" }).click();
  await page
    .getByRole("button", { name: /내 책장에 꽂기$/ })
    .first()
    .click();
  await page.getByLabel("읽은 연도").selectOption("2015");
  await page.getByRole("button", { name: "2015년에 꽂기" }).click();
  await expect(page.getByText("꽂았습니다")).toBeVisible();
  await page.getByRole("link", { name: "stand" }).click();
  await expect(page.getByRole("button", { name: "2015", exact: true })).toBeVisible();
});

test.describe("고해상도 화면", () => {
  test.use({ deviceScaleFactor: 2 });
  const cover = (page: Page) => selected(page).locator("[data-face=cover]");
  const sharp = (page: Page) => cover(page).locator('img[src$="/XL"]');

  test("멎으면 같은 자리에 XL 을 겹치고, 넘기는 동안에는 받지 않는다", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (r) => r.url().endsWith("/XL") && requested.push(r.url()));
    await signIn(page);
    await expect(sharp(page)).toHaveCount(1);
    const box = await sharp(page).boundingBox();
    expect(box).toEqual(await cover(page).locator('img[src$="/L"]').boundingBox());
    expect(await sharp(page).evaluate((el: HTMLImageElement) => el.complete && el.naturalHeight)).toBe(1200);
    await page.waitForLoadState("networkidle");

    await page.getByRole("listbox").focus();
    requested.length = 0;
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(80);
    }
    expect(requested).toEqual([]);
    // 이미 겹친 책등은 움직이기 시작해도 깨지지 않는다
    const spines = page.locator("[data-face=spine] img:not([data-ready])");
    await expect.poll(() => spines.count()).toBeGreaterThan(3);
    await page.waitForLoadState("networkidle");
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(100);
    expect(await spines.count()).toBeGreaterThan(3);
    for (const img of await page
      .locator("[data-face] img[data-ready], [data-face] img:not([class*=opacity-0])")
      .all())
      expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    // 지나온 표지는 다시 L 만 남는다
    await expect(sharp(page)).toHaveCount(1);
    await expect(page.locator('[data-face=cover] img[src$="/XL"]')).toHaveCount(1);
  });

  test("XL 이 없거나 대체 이미지면 L 을 그대로 둔다", async ({ page }) => {
    await signIn(page);
    await page.getByRole("listbox").focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    for (const title of ["죄와 벌", "노인과 바다"]) {
      await expect(activeTitle(page)).toHaveText(title);
      const answer = page.waitForResponse(/\/cover\/.*\/XL$/);
      await answer;
      await page.waitForTimeout(400);
      await expect(sharp(page)).toHaveCount(0);
      await expect(cover(page).locator('img[src$="/L"]')).toHaveCSS("opacity", "1");
      await page.keyboard.press("ArrowRight");
    }
  });

  test("작은 표지는 작은 크기만, 순위 1위는 XL 을 받는다", async ({ page }) => {
    const requested: string[] = [];
    page.on("request", (r) => r.url().includes("/demo-image/") && requested.push(r.url()));
    await page.goto("/rank?year=2025");
    await expect(page.locator("main ol").first().locator('img[src$="/XL"]').first()).toBeVisible();
    const small = page.locator("main ol").nth(1).locator("img");
    for (const img of await small.all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(/\/M$/);
    }
    await page.goto(`${VISITOR}?view=list`);
    await expect(page.locator("[data-row] img").first()).toBeVisible();
    requested.length = 0;
    await page.waitForTimeout(1200);
    expect(requested.filter((url) => url.endsWith("/XL"))).toEqual([]);
  });
});
