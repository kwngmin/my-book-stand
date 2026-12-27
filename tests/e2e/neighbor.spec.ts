import { expect, test, type Page } from "@playwright/test";

const NEIGHBOR = "/s/dem2reader";

const actAs = (page: Page, user: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
const back = (page: Page) =>
  page.locator("main").getByRole("button", { name: "뒤로 가기" }).filter({ visible: true });
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name });
const cover = (page: Page) => page.getByRole("listbox").filter({ visible: true });

/** 이웃의 책장 안에서 연도를 바꾸고 내 서재를 오간다 */
async function wander(page: Page) {
  await expect(cover(page)).toBeVisible();
  await page.getByRole("button", { name: /연도 고르기$/ }).click();
  await page.getByRole("menuitemradio", { name: /^2025년/ }).click();
  await expect(page).toHaveURL(/year=2025/);
  await tab(page, "내 서재").click();
  await page.locator("[data-library-book]").filter({ visible: true }).nth(3).click();
  await expect(cover(page)).toBeVisible();
  await tab(page, "내 서재").click();
  await expect(page.locator("[data-library-book]").filter({ visible: true }).first()).toBeVisible();
}

for (const [name, old] of [
  ["방문 기록을 읽는 브라우저", false],
  ["읽지 못하는 옛 브라우저", true],
] as const)
  test(`${name}에서 이웃의 책장 안을 돌아다녔어도 한 번에 나와 보던 스크롤로 돌아온다`, async ({ page }) => {
    if (old)
      await page.addInitScript(() => {
        Reflect.deleteProperty(Window.prototype, "navigation");
        Reflect.deleteProperty(window, "navigation");
      });
    await page.setViewportSize({ width: 800, height: 500 });
    await actAs(page, old ? "demo-reader-20" : "demo-reader-19");
    await page.goto("/rank?from=dem2reader");
    expect(await page.evaluate(() => "navigation" in window)).toBe(!old);
    const ranking = page.locator("[data-ranking]");
    await ranking.evaluate((el) => el.scrollTo({ top: 260 }));
    await tab(page, "독서기록부").click();
    await wander(page);
    await back(page).click();
    await expect(page).toHaveURL(/\/rank\?from=dem2reader$/);
    await expect(ranking).toBeVisible();
    expect(await ranking.evaluate((el) => el.scrollTop)).toBe(260);

    await tab(page, "둘러보기").click();
    for (const code of ["dem2reader", "dem2nanum2"]) {
      await page.locator("[data-add-friend]").click();
      await page.locator("#friend-code").fill(code);
      await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await page.addStyleTag({ content: "[data-friend-row] { min-height: 300px }" }); // 스크롤될 만큼 길게
    const list = page.locator("main:visible div:has(> div > section)");
    await list.evaluate((el) => el.scrollTo({ top: 30 }));
    expect(await list.evaluate((el) => el.scrollTop)).toBe(30);
    await page.locator("[data-friend-row]").first().click();
    await wander(page);
    // 두 번 잇달아 눌러도 더 멀리 가지 않는다
    await back(page).dblclick();
    await expect(page).toHaveURL(/\/friends$/);
    await expect(page.locator("[data-friend-row]").first()).toBeVisible();
    expect(await list.evaluate((el) => el.scrollTop)).toBe(30);
    // 브라우저의 뒤로 가기는 둘러보기에 오기 전의 화면으로 간다. 옛 브라우저에서는 이웃의 책장이다
    await page.goBack();
    await expect(page).toHaveURL(old ? /\/s\/dem2nanum2/ : /\/rank/);
  });

test("브라우저의 뒤로 가기는 이웃의 책장 안에서도 한 걸음씩 돌아간다", async ({ page }) => {
  await actAs(page, "demo-reader-21");
  await page.goto("/rank?from=dem2reader");
  await tab(page, "독서기록부").click();
  await wander(page);
  await page.goBack();
  await expect(cover(page)).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/view=library/);
  await expect(page.locator("[data-library-book]").filter({ visible: true }).first()).toBeVisible();
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/rank/);
  await page.goForward();
  await expect(page).toHaveURL(/\/s\/dem2reader/);
  await back(page).click();
  await expect(page).toHaveURL(/\/rank/);
});

test("링크로 바로 들어왔으면 로그인한 사람은 둘러보기로, 아니면 소개 화면으로 간다", async ({ page }) => {
  await page.goto(NEIGHBOR);
  await wander(page);
  await back(page).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.getByRole("link", { name: "로그인하고 시작하기" }).first()).toBeVisible();
  await actAs(page, "demo-reader-21");
  await page.goto(NEIGHBOR);
  await wander(page);
  await back(page).click();
  await expect(page).toHaveURL(/\/friends$/);
  await expect(page.getByRole("heading", { level: 1, name: "둘러보기" })).toBeVisible();
  // 내 책장에는 없다
  await tab(page, "독서기록부").click();
  await expect(page.getByRole("heading", { level: 1, name: "독서기록부" })).toBeVisible();
  await expect(back(page)).toHaveCount(0);
});

test("서버가 느려도 뒤로 가기는 처음부터 제자리에서 눌리고, 이름은 책장과 함께 와서 연도 버튼이 움직이지 않는다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-11");
  await page.goto("/friends");
  for (const code of ["dem2reader", "dem2nanum2"]) {
    await page.locator("[data-add-friend]").click();
    await page.locator("#friend-code").fill(code);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await page.waitForLoadState("networkidle"); // 화면의 틀은 미리 받아 둔다
  await page.route("**/*", async (route) => {
    if (route.request().headers()["rsc"]) await new Promise((resolve) => setTimeout(resolve, 1200));
    await route.continue().catch(() => {});
  });
  const rows = page.locator("[data-friend-row]");
  const loading = page.locator("main[aria-busy=true]").filter({ visible: true });
  const arrow = () => back(page).locator("svg").boundingBox();

  // 불러오는 동안 나온다
  await rows.last().click();
  await expect(loading).toBeVisible();
  await back(page).click({ timeout: 600 });
  await expect(page).toHaveURL(/\/friends$/);
  await expect(rows.first()).toBeVisible();

  // 끝까지 기다린다
  await page.evaluate(() => {
    const places: string[] = [];
    Object.assign(window, { places });
    const watch = () => {
      const year = [...document.querySelectorAll("main [aria-label$='연도 고르기']")].find((el) =>
        el.checkVisibility(),
      );
      const { x, y, width } = year?.getBoundingClientRect() ?? {};
      if (year && places.at(-1) !== [x, y, width].join()) places.push([x, y, width].join());
      requestAnimationFrame(watch);
    };
    watch();
  });
  await rows.first().click();
  await expect(loading).toBeVisible();
  const early = await arrow();
  await expect(cover(page)).toBeVisible();
  await expect(back(page).locator("[data-friend]")).toHaveText("책 읽는 고양이");
  expect(await arrow()).toEqual(early);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as unknown as { places: string[] }).places)).toHaveLength(1);

  // 내 책장을 불러오는 동안에는 없다
  await back(page).click();
  await expect(rows.first()).toBeVisible();
  await tab(page, "독서기록부").click();
  await expect(loading).toBeVisible();
  await expect(back(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1, name: "독서기록부" })).toBeVisible();
  await expect(back(page)).toHaveCount(0);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1440, 900],
] as const)
  test(`${width}×${height} 이웃의 책장에서 뒤로 가기는 48px 로 눌리고, 툴바와 책 추가는 내 책장과 같은 자리다`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await actAs(page, "demo-reader-22");
    await page.goto("/friends");
    const places = async () => {
      const add = page.getByRole("button", { name: "책 추가", exact: true });
      await expect(add).toBeVisible();
      return [await page.getByRole("navigation", { name: "화면" }).boundingBox(), await add.boundingBox()];
    };
    const here = await places();
    await page.goto("/");
    await expect(cover(page)).toBeVisible();
    expect(await places()).toEqual(here);
    await page.goto(NEIGHBOR);
    await expect(cover(page)).toBeVisible();
    expect(await places()).toEqual(here);
    const reach = await back(page).evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const mine = (dx: number, dy: number) =>
        document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy)?.closest("button, a") === el;
      return [mine(-23, 0), mine(23, 0), mine(0, -21), mine(0, 23), x >= 0];
    });
    expect(reach).toEqual(Array(5).fill(true));
    const boxes = await page
      .locator("[data-back], main [aria-label$='연도 고르기'], main [aria-label='목록 열기']")
      .filter({ visible: true })
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON() as DOMRect));
    expect(boxes).toHaveLength(3);
    for (const [i, box] of boxes.slice(1).entries())
      expect(box.x).toBeGreaterThanOrEqual(boxes[i]!.x + boxes[i]!.width);
    expect(boxes.at(-1)!.x + boxes.at(-1)!.width).toBeLessThanOrEqual(width);
    // 앱바는 다른 화면과 같다. 저장하지 않은 이웃이라 버튼에는 화살표만 있다
    await expect(page.locator("header > a")).toContainText("MyBookStand");
    await expect(back(page)).toHaveText("뒤로 가기");
    // 내 서재에서도 같은 자리다
    const place = await back(page).boundingBox();
    await tab(page, "내 서재").click();
    await expect(page.getByRole("heading", { level: 2, name: "서재" })).toBeVisible();
    expect(await back(page).boundingBox()).toEqual(place);
  });

test("이웃의 책장을 보면서 꽂은 책은 내 책장에만 들어가고, 보던 자리에 머문다", async ({ page, request }) => {
  await actAs(page, "demo-reader-23");
  const readNeighbor = async () => (await request.get("/api/shelf/dem2reader/2026")).text();
  const before = await readNeighbor();
  await page.goto(`${NEIGHBOR}?year=2025`);
  await expect(cover(page)).toBeVisible();
  const add = page.getByRole("button", { name: "책 추가", exact: true });
  const dialog = page.getByRole("dialog", { name: "책 추가" });
  const put = async () => {
    await add.click();
    await expect(dialog).toContainText("내 독서기록부 2026년에 추가됩니다");
    await page.getByRole("searchbox").fill("변신 4");
    await page.keyboard.press("Enter");
    await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
    await page.getByRole("button", { name: /권 추가$/ }).click();
  };
  await put();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("내 독서기록부 2026년에 1권을 추가했습니다")).toBeVisible();
  await expect(page).toHaveURL(/\/s\/dem2reader\?year=2025$/);
  expect(await readNeighbor()).toBe(before);
  // 이미 있는지는 내 책장으로 가린다
  await put();
  await expect(dialog.getByRole("alert")).toHaveText("이미 2026년에 추가한 책입니다");
  await page.keyboard.press("Escape");
  await tab(page, "둘러보기").click();
  await tab(page, "독서기록부").click();
  await expect(page.getByRole("heading", { level: 1, name: "독서기록부" })).toBeVisible();
  await expect(page.locator("[role=listbox] ~ div h2").filter({ visible: true })).toHaveText("변신 4");
});

test("이웃의 책장에서도 100권 제한은 내 책장의 권수로 본다", async ({ page }) => {
  await actAs(page, "demo-me");
  await page.goto(NEIGHBOR);
  await page.getByRole("button", { name: "책 추가", exact: true }).click();
  await page.getByRole("searchbox").fill("변신 4");
  await page.keyboard.press("Enter");
  await page.getByRole("list", { name: "검색 결과" }).getByRole("button").first().click();
  await page.getByRole("button", { name: /권 추가$/ }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("최대 100권");
});
