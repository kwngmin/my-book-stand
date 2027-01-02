import { expect, test, type Page, type Request } from "@playwright/test";
import { currentYear } from "./years";

/** 바꾸는 시험이 없는 예시 사용자 */
const actAs = (page: Page, id: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: id, url: "http://127.0.0.1:3113" }]);
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name });

const forScreen = (request: Request) => {
  const headers = request.headers();
  return "rsc" in headers && !("next-router-prefetch" in headers);
};
const forAction = (request: Request) => "next-action" in request.headers();

/** 화면을 통째로 미리 받지 못하게 한다(틀은 받는다). 연결이 느려 다 받기 전에 누른 것과 같다 */
const notAhead = (page: Page) =>
  page.route("**/*", (route) =>
    route.request().headers()["next-router-prefetch"] === "2" ? route.abort() : route.fallback(),
  );

/** 고른 요청을 ms 만큼 늦춘다 */
const slow = (page: Page, which: (request: Request) => boolean, ms: number) =>
  page.route("**/*", async (route) => {
    if (which(route.request())) await new Promise((resolve) => setTimeout(resolve, ms));
    await route.fallback().catch(() => {});
  });

/** 기다리기 시작한 지 200ms 가 안 되어 드러난 표시와, 그동안 밀린 정도 */
const watch = (page: Page) =>
  page.evaluate(() => {
    const seen = { early: 0, shift: 0 };
    const since = new Map<Element, number>();
    Object.assign(window, { seen });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) seen.shift += (entry as unknown as { value: number }).value;
    }).observe({ type: "layout-shift" });
    const look = () => {
      for (const el of document.querySelectorAll("[data-skeleton], [data-loading-indicator]")) {
        if (!since.has(el)) since.set(el, performance.now());
        if (performance.now() - since.get(el)! < 180)
          seen.early = Math.max(seen.early, Number(getComputedStyle(el).opacity));
      }
      requestAnimationFrame(look);
    };
    look();
  });
const seen = (page: Page) =>
  page.evaluate(() => (window as unknown as { seen: { early: number; shift: number } }).seen);

/** 위 왼쪽의 연도 메뉴에서 고른다 */
const pickYear = async (page: Page, year: number) => {
  await page
    .getByRole("main")
    .getByRole("button", { name: /연도 고르기$/ })
    .click();
  await page.getByRole("menuitemradio", { name: new RegExp(`^${year}년`) }).click();
};

for (const [name, mark] of [
  ["어워드", "[data-skeleton]"],
  ["독서기록부", "[data-loading-indicator]"],
] as const) {
  const from = name === "어워드" ? "/support" : "/awards";
  const loading = (page: Page) => page.locator("main[aria-busy=true]").filter({ visible: true });

  test(`${name} 을(를) 늦게 열면 200ms 뒤에 표시가 나왔다가 내용으로 바뀌고, 아무것도 밀리지 않는다`, async ({
    page,
  }) => {
    await actAs(page, "demo-reader-14");
    await notAhead(page);
    await page.goto(from);
    await page.waitForLoadState("networkidle");
    await slow(page, forScreen, 1200);
    await watch(page);
    await tab(page, name).click();
    // 화면 이름은 기다리지 않는다
    await expect(loading(page).getByRole("heading", { level: 1 })).toContainText(name);
    await expect(loading(page).locator(mark).last()).toHaveCSS("opacity", "1");
    await expect(loading(page)).toHaveCount(0);
    await expect(page.getByRole("heading", { level: 1, name }).filter({ visible: true })).toBeVisible();
    await page.waitForTimeout(400);
    // 200ms 안에 끝났다면 아무것도 보이지 않았다
    expect(await seen(page)).toEqual({ early: 0, shift: 0 });
  });
}

test("어워드의 연도를 늦게 바꾸면 스켈레톤이 순위를 덮고, 새 순위가 오면 사라진다", async ({ page }) => {
  await page.goto(`/awards?year=${currentYear - 1}`);
  await page.waitForLoadState("networkidle");
  await slow(page, forScreen, 1200);
  await pickYear(page, currentYear - 2);
  const skeleton = page.locator("main [data-skeleton]");
  await expect(skeleton).toHaveCSS("opacity", "1");
  await expect(page.locator("[data-ranking]").locator("xpath=ancestor::div[1]")).toHaveCSS("opacity", "0");
  await expect(skeleton).toHaveCount(0);
  await expect(page.locator("[data-ranking]").locator("xpath=ancestor::div[1]")).toHaveCSS("opacity", "1");
  await expect(page).toHaveURL(new RegExp(`year=${currentYear - 2}`));
});

test("처음 찾을 때는 스켈레톤이, 다시 찾을 때는 옛 결과 위에 표시가 나오고 창의 크기는 그대로다", async ({
  page,
}) => {
  await actAs(page, "demo-reader-14");
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await slow(page, forAction, 900);
  await page.getByRole("button", { name: "책 추가" }).click();
  const dialog = page.getByRole("dialog");
  await page.getByRole("searchbox").fill("소설");
  await page.keyboard.press("Enter");
  await expect(dialog.locator("[data-skeleton]")).toHaveCSS("opacity", "1");
  // 돋보기는 그대로 있고 꺼져 있다
  await expect(dialog.getByRole("button", { name: "찾기", exact: true })).toBeDisabled();
  const box = await dialog.boundingBox();
  await expect(dialog.locator("[data-skeleton]")).toHaveCount(0);
  await dialog.locator("[data-origin=FOREIGN]").click();
  await expect(dialog.locator("[data-loading-indicator]")).toHaveCSS("opacity", "1");
  expect(await dialog.boundingBox()).toEqual(box);
  await expect(dialog.locator("[data-loading-indicator]")).toHaveCount(0);
  expect(await dialog.boundingBox()).toEqual(box);
});

test("저장하는 동안 버튼은 곧바로 꺼지고 가운데에 표시가 돈다. 버튼의 폭은 그대로다", async ({ page }) => {
  await actAs(page, "demo-reader-15");
  await page.goto("/support");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /프로필 메뉴$/ }).click();
  await page
    .getByRole("dialog", { name: /프로필 메뉴$/ })
    .getByRole("button", { name: "내 정보" })
    .click();
  const input = page.getByLabel("닉네임", { exact: true });
  await expect(input).toBeEnabled();
  await slow(page, forAction, 1000);
  await input.fill("느린 사람");
  const save = page.getByRole("dialog").getByRole("button", { name: "닉네임 변경하기" });
  // 창이 열리는 움직임(scale)에 흔들리지 않게 잰다
  const width = () => save.evaluate((el) => (el as HTMLElement).offsetWidth);
  const before = await width();
  await save.click();
  await expect(save).toBeDisabled({ timeout: 150 });
  const ring = save.locator("[data-circular]");
  await expect(ring).toHaveCSS("opacity", "1");
  expect(await width()).toBe(before);
  const mark = await ring.locator("svg").evaluate((el) => {
    const { offsetParent } = el.parentElement!;
    return [offsetParent!.clientWidth, el.parentElement!.clientWidth, el.clientWidth];
  });
  expect(mark).toEqual([before - 2, before - 2, 24]);
  await expect(page.getByText("닉네임을 바꿨습니다")).toBeVisible();
});

test("로그인을 기다리는 동안 화면 가운데에 표시가 뜨고, 뒤로 돌아오면 남아 있지 않다", async ({ page }) => {
  await page.goto("/login");
  await page.waitForLoadState("networkidle");
  await slow(page, forAction, 3000);
  const button = page.getByRole("button", { name: /시작하기/ });
  const inside = await button.innerHTML();
  await button.click();
  const mark = page.locator("[data-loading-indicator]");
  await expect(mark).toHaveCSS("opacity", "1");
  const box = (await mark.boundingBox())!;
  const { width, height } = page.viewportSize()!;
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(1);
  expect(Math.abs(box.y + box.height / 2 - height / 2)).toBeLessThan(1);
  // 카카오 버튼 안에는 아무것도 넣지 않는다
  expect(await button.innerHTML()).toBe(inside);
  // 브라우저가 떠나던 화면을 그대로 되살렸을 때(bfcache)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(mark).toHaveCount(0);
});

test("받는 중인 책은 막대로 자리를 지키고, 끝내 받지 못하면 글자로 바뀐다", async ({ page }) => {
  await actAs(page, "demo-reader-14");
  await page.clock.install();
  await page.route("**/api/library/*", async (route) => {
    const response = await route.fetch();
    const { books } = (await response.json()) as { books: object[] };
    const [first, ...rest] = books;
    const waiting = { ...first, title: "", author: "", coverUrl: null, status: "pending" };
    await route.fulfill({ response, json: { books: [waiting, ...rest] } });
  });
  await page.goto("/");
  await tab(page, "내 서재").click();
  const rows = page.locator("[data-library-book]");
  // 표지, 제목, 지은이
  await expect(rows.first().locator("[data-pending]")).toHaveCount(3);
  const height = async (n: number) => (await rows.nth(n).boundingBox())!.height;
  expect(await height(0)).toBe(await height(1));
  for (let i = 0; i < 14; i++) {
    await page.clock.runFor(3000);
    await page.waitForTimeout(80); // 답이 오가는 것은 진짜 시간이다
  }
  await expect(rows.first().locator("[data-pending]")).toHaveCount(0);
  await expect(rows.first()).toContainText("불러오는 중");
  expect(await height(0)).toBe(await height(1));
});

test("동작 줄이기를 켜면 돌거나 깜빡이지 않는다", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await actAs(page, "demo-reader-14");
  await notAhead(page);
  await page.goto("/support");
  await page.waitForLoadState("networkidle");
  await slow(page, forScreen, 1200);
  const moving = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((each) => each.effect?.getTiming().iterations === Infinity)
        .map((each) => (each as CSSAnimation).animationName.replace(/^.*?_|_.*$/g, "")),
    );
  await tab(page, "어워드").click();
  await expect(page.locator("main [data-skeleton]").last()).toHaveCSS("opacity", "1");
  expect(await moving()).toEqual([]);
  await expect(page.locator("main [data-skeleton]")).toHaveCount(0);
  await tab(page, "독서기록부").click();
  await expect(page.locator("[data-loading-indicator]")).toHaveCSS("opacity", "1");
  // 모양 하나만 천천히 옅어진다
  expect(await moving()).toHaveLength(1);
  await context.close();
});
