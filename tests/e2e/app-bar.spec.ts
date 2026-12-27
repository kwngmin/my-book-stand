import { expect, test, type Page } from "@playwright/test";

const actAs = (page: Page, user: string) =>
  page.context().addCookies([{ name: "mbs-demo-user", value: user, url: "http://127.0.0.1:3113" }]);
const tab = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "화면" }).getByRole("link", { name });
const profile = (page: Page) =>
  page.getByRole("button", { name: /프로필 메뉴$|^프로필$/ }).filter({ visible: true });
const adder = (page: Page) =>
  page.locator("header").getByRole("button", { name: "이웃 책장 추가" }).filter({ visible: true });
const back = (page: Page) => page.locator("header [data-back]:visible");

test("서버가 느려도 화면을 오가는 내내 언어와 프로필 버튼이 같은 자리에 그대로 있다", async ({ page }) => {
  await actAs(page, "demo-reader-2");
  await page.goto("/friends");
  await adder(page).click();
  await page.locator("#friend-code").fill("dem2nanum2");
  await page.keyboard.press("Enter");
  await expect(page.locator("[data-friend-row]")).toHaveCount(1);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.route("**/*", async (route) => {
    if (route.request().headers()["rsc"]) await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue().catch(() => {});
  });
  // 처음의 두 버튼이 프레임마다 화면에 있는지, 움직이지 않았는지 본다. 새로 그린 버튼은 처음의 것이 아니다
  await page.evaluate(() => {
    const buttons = ["언어 고르기", "프로필 메뉴"].map((name) =>
      document.querySelector<HTMLElement>(`header button[aria-label$="${name}"]`)!,
    );
    const place = (el: HTMLElement) => {
      const { x, y, width } = el.getBoundingClientRect();
      return [el.isConnected && el.checkVisibility({ opacityProperty: true }), x, y, width].join();
    };
    const first = buttons.map(place).join("|");
    const seen = { frames: 0, broken: [] as string[] };
    const watch = () => {
      seen.frames++;
      const now = buttons.map(place).join("|");
      if (now !== first) seen.broken.push(`${window.location.pathname} ${now}`);
      requestAnimationFrame(watch);
    };
    watch();
    Object.assign(window, { seen });
  });

  const arrived = (path: RegExp) => expect(page).toHaveURL(path);
  await tab(page, "어워드").click();
  await arrived(/\/rank/);
  await expect(adder(page)).toHaveCount(0);
  await expect(page.locator("[data-ranking]:visible")).toBeVisible();
  await tab(page, "둘러보기").click();
  await arrived(/\/friends/);
  await expect(adder(page)).toBeVisible();
  await page.locator("[data-friend-row]").click();
  await arrived(/\/s\/dem2nanum2/);
  await expect(back(page)).toBeVisible();
  await expect(page.locator("header [data-friend]:visible")).toBeVisible();
  await expect(adder(page)).toHaveCount(0);
  await back(page).click();
  await arrived(/\/friends/);
  await expect(back(page)).toHaveCount(0);
  await expect(page.locator("header [data-friend]:visible")).toHaveCount(0);
  await tab(page, "한해책장").click();
  await arrived(/\/s\/(?!dem2nanum2)/);
  await expect(page.locator("main:visible h1")).toHaveText("내 책장");
  await tab(page, "모든책장").click();
  await arrived(/view=library/);
  await tab(page, "어워드").click();
  await arrived(/\/rank/);
  await expect(page.locator("[data-ranking]:visible")).toBeVisible();

  const seen = await page.evaluate(
    () => (window as unknown as { seen: { frames: number; broken: string[] } }).seen,
  );
  expect(seen.frames).toBeGreaterThan(60);
  expect(seen.broken).toEqual([]);
});

test("다른 탭에서 로그아웃하거나 계정을 바꾸면 다음 화면의 앱바에 바로 나온다", async ({ page }) => {
  await actAs(page, "demo-reader-3");
  await page.goto("/rank");
  await expect(profile(page)).toHaveAccessibleName(/님의 프로필 메뉴$|익명.*프로필 메뉴$/);
  const before = await profile(page).textContent();
  await page.context().clearCookies();
  await tab(page, "둘러보기").click();
  await expect(page.getByRole("main").getByRole("link", { name: "로그인" })).toBeVisible();
  await expect(profile(page)).not.toHaveText(before!);
  await expect(page.getByRole("button", { name: "책 꽂기", exact: true })).toHaveCount(0);

  await actAs(page, "demo-reader-1"); // 닉네임이 "책 읽는 고양이"
  await tab(page, "어워드").click();
  await expect(profile(page)).toContainText("책 읽는 고양이");
});

test("프로필 메뉴를 연 채로 뒤로 가면 메뉴가 닫힌다", async ({ page }) => {
  await actAs(page, "demo-reader-4");
  await page.goto("/rank");
  await tab(page, "둘러보기").click();
  await expect(adder(page)).toBeVisible();
  await profile(page).click();
  await expect(page.getByRole("menu")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/rank/);
  await expect(page.getByRole("menu")).toHaveCount(0);
});
